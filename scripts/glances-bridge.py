"""Lightweight offline JSON streaming bridge over the installed Glances library.

Works around an upstream Glances 4.5.x bug where `--stdout-json` exits after one
frame because GlancesStdoutJson.update() returns True (interpreted as exit key).
Also disables PyPI update checks for 100% offline operation and provides a fast
native process sampler (sub-millisecond on Windows via NtQuerySystemInformation)
so Top-N process lists never stall the collector.
"""

from __future__ import annotations

import argparse
import ctypes
import json
import os
import signal
import sys
import time

import psutil


def _create_win_sampler():
    from ctypes import wintypes

    class UNICODE_STRING(ctypes.Structure):
        _fields_ = [
            ("Length", wintypes.USHORT),
            ("MaximumLength", wintypes.USHORT),
            ("Buffer", ctypes.c_void_p),
        ]

    class SYSTEM_PROCESS_INFORMATION(ctypes.Structure):
        _fields_ = [
            ("NextEntryOffset", wintypes.ULONG),
            ("NumberOfThreads", wintypes.ULONG),
            ("WorkingSetPrivateSize", ctypes.c_int64),
            ("HardFaultCount", wintypes.ULONG),
            ("NumberOfThreadsHighWatermark", wintypes.ULONG),
            ("CycleTime", ctypes.c_uint64),
            ("CreateTime", ctypes.c_int64),
            ("UserTime", ctypes.c_int64),
            ("KernelTime", ctypes.c_int64),
            ("ImageName", UNICODE_STRING),
            ("BasePriority", ctypes.c_long),
            ("UniqueProcessId", ctypes.c_void_p),
            ("InheritedFromUniqueProcessId", ctypes.c_void_p),
            ("HandleCount", wintypes.ULONG),
            ("SessionId", wintypes.ULONG),
            ("UniqueProcessKey", ctypes.c_size_t),
            ("PeakVirtualSize", ctypes.c_size_t),
            ("VirtualSize", ctypes.c_size_t),
            ("PageFaultCount", wintypes.ULONG),
            ("PeakWorkingSetSize", ctypes.c_size_t),
            ("WorkingSetSize", ctypes.c_size_t),
        ]

    ntdll = ctypes.WinDLL("ntdll")
    STATUS_INFO_LENGTH_MISMATCH = 0xC0000004
    SYSTEM_PROCESS_INFO = 5

    class WindowsFastProcessSampler:
        def __init__(self) -> None:
            self._buf_size = 2 * 1024 * 1024
            self._buf = (ctypes.c_ubyte * self._buf_size)()
            self._prev_times: dict[tuple[int, int], int] = {}
            self._prev_mono: float | None = None
            self._cpu_count = max(1, os.cpu_count() or 1)
            self._total_mem = max(1, psutil.virtual_memory().total)

        def sample(self) -> list[dict[str, object]]:
            ret_len = wintypes.ULONG(0)
            while True:
                status = ntdll.NtQuerySystemInformation(
                    SYSTEM_PROCESS_INFO,
                    self._buf,
                    self._buf_size,
                    ctypes.byref(ret_len),
                )
                if (status & 0xFFFFFFFF) == STATUS_INFO_LENGTH_MISMATCH:
                    self._buf_size = max(ret_len.value + 131072, self._buf_size * 2)
                    self._buf = (ctypes.c_ubyte * self._buf_size)()
                    continue
                if status != 0:
                    return []
                break

            now = time.monotonic()
            dt = (now - self._prev_mono) if self._prev_mono is not None else 0.0
            base = ctypes.addressof(self._buf)
            offset = 0
            next_times: dict[tuple[int, int], int] = {}
            grouped: dict[str, dict[str, object]] = {}

            while True:
                spi = SYSTEM_PROCESS_INFORMATION.from_address(base + offset)
                pid = int(spi.UniqueProcessId or 0)
                if pid != 0:
                    if spi.ImageName.Buffer and spi.ImageName.Length:
                        name = ctypes.wstring_at(
                            spi.ImageName.Buffer, spi.ImageName.Length // 2
                        )
                    else:
                        name = "System"

                    key = (pid, int(spi.CreateTime))
                    total_ticks = int(spi.UserTime) + int(spi.KernelTime)
                    next_times[key] = total_ticks

                    cpu_pct = 0.0
                    if dt > 0.05 and key in self._prev_times:
                        delta_ticks = total_ticks - self._prev_times[key]
                        if delta_ticks > 0:
                            cpu_sec = delta_ticks * 1e-7
                            cpu_pct = (cpu_sec / (dt * self._cpu_count)) * 100.0

                    rss = (
                        int(spi.WorkingSetPrivateSize)
                        if spi.WorkingSetPrivateSize > 0
                        else int(spi.WorkingSetSize)
                    )
                    if rss < 0:
                        rss = 0

                    group_key = name.lower()
                    entry = grouped.get(group_key)
                    if entry is None:
                        grouped[group_key] = {
                            "name": name,
                            "count": 1,
                            "cpu_percent": cpu_pct,
                            "rss": rss,
                            "max_rss": rss,
                            "cpu_normalized": True,
                        }
                    else:
                        entry["count"] = int(entry["count"]) + 1
                        entry["cpu_percent"] = float(entry["cpu_percent"]) + cpu_pct
                        entry["rss"] = int(entry["rss"]) + rss
                        if rss > int(entry["max_rss"]):
                            entry["max_rss"] = rss
                            entry["name"] = name

                if spi.NextEntryOffset == 0:
                    break
                offset += spi.NextEntryOffset

            self._prev_times = next_times
            self._prev_mono = now
            return _select_top_groups(grouped, self._total_mem)

    return WindowsFastProcessSampler()


class PosixFastProcessSampler:
    def __init__(self) -> None:
        self._cpu_count = max(1, os.cpu_count() or 1)
        self._total_mem = max(1, psutil.virtual_memory().total)

    def sample(self) -> list[dict[str, object]]:
        grouped: dict[str, dict[str, object]] = {}
        for proc in psutil.process_iter(
            ["pid", "name", "cpu_percent", "memory_info"]
        ):
            try:
                info = proc.info
                pid = info.get("pid") or 0
                name = (info.get("name") or "").strip()
                if pid == 0 or not name:
                    continue
                cpu_raw = float(info.get("cpu_percent") or 0.0)
                cpu_pct = max(0.0, cpu_raw / self._cpu_count)
                mem_info = info.get("memory_info")
                rss = int(getattr(mem_info, "rss", 0) or 0)

                entry = grouped.get(name)
                if entry is None:
                    grouped[name] = {
                        "name": name,
                        "count": 1,
                        "cpu_percent": cpu_pct,
                        "rss": rss,
                        "max_rss": rss,
                        "cpu_normalized": True,
                    }
                else:
                    entry["count"] = int(entry["count"]) + 1
                    entry["cpu_percent"] = float(entry["cpu_percent"]) + cpu_pct
                    entry["rss"] = int(entry["rss"]) + rss
                    if rss > int(entry["max_rss"]):
                        entry["max_rss"] = rss
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue

        return _select_top_groups(grouped, self._total_mem)


def _select_top_groups(
    grouped: dict[str, dict[str, object]],
    total_mem: int,
    limit: int = 20,
) -> list[dict[str, object]]:
    items = list(grouped.values())
    top_cpu = sorted(
        items,
        key=lambda x: (float(x["cpu_percent"]), int(x["rss"])),
        reverse=True,
    )[:limit]
    top_mem = sorted(
        items,
        key=lambda x: int(x["rss"]),
        reverse=True,
    )[:limit]

    merged: dict[str, dict[str, object]] = {}
    for item in (*top_cpu, *top_mem):
        key = str(item["name"]).lower()
        if key not in merged:
            rss = int(item["rss"])
            merged[key] = {
                "name": item["name"],
                "count": int(item["count"]),
                "cpu_percent": round(min(100.0, float(item["cpu_percent"])), 2),
                "memory_percent": round(min(100.0, (rss / total_mem) * 100.0), 2),
                "rss": rss,
                "cpu_normalized": True,
            }
    return list(merged.values())


def create_process_sampler():
    if sys.platform == "win32":
        try:
            return _create_win_sampler()
        except Exception:
            pass
    return PosixFastProcessSampler()


def build_glances_args(plugins: list[str], refresh: float):
    from glances.main import GlancesMain

    cli_args = [
        "--disable-check-update",
        "--disable-history",
        "--disable-plugin",
        "all",
        "--enable-plugin",
        ",".join(plugins),
        "-t",
        str(refresh),
    ]
    orig_argv = sys.argv
    try:
        sys.argv = ["glances", *cli_args]
        core = GlancesMain()
        return core.get_config(), core.get_args()
    finally:
        sys.argv = orig_argv


def main() -> int:
    parser = argparse.ArgumentParser(description="Glances JSON stdout stream bridge")
    parser.add_argument("--plugins", default="cpu,mem,network,diskio,sensors,gpu")
    parser.add_argument("--interval", type=float, default=1.0)
    ns = parser.parse_args()

    requested = [p.strip() for p in ns.plugins.split(",") if p.strip()]
    want_processlist = "processlist" in requested
    glances_plugins = [p for p in requested if p != "processlist"]
    if not glances_plugins:
        glances_plugins = ["cpu"]
    interval = max(0.5, float(ns.interval))

    running = True

    def handle_stop(_signum, _frame):
        nonlocal running
        running = False

    signal.signal(signal.SIGINT, handle_stop)
    signal.signal(signal.SIGTERM, handle_stop)

    config, g_args = build_glances_args(glances_plugins, interval)

    from glances.stats import GlancesStats

    stats = GlancesStats(config=config, args=g_args)
    self_proc = psutil.Process()
    cpu_count = max(1, os.cpu_count() or 1)
    proc_sampler = create_process_sampler() if want_processlist else None

    # Prime baseline counters for network/disk/process CPU rates
    stats.update()
    try:
        self_proc.cpu_percent(interval=None)
    except Exception:
        pass
    if proc_sampler is not None:
        try:
            proc_sampler.sample()
        except Exception:
            pass
    time.sleep(min(0.4, interval))

    while running:
        t0 = time.monotonic()
        for plugin in glances_plugins:
            p = stats.get_plugin(plugin)
            if p is not None and hasattr(p, "refresh_timer"):
                p.refresh_timer.set(0)
        stats.update()

        payload: dict[str, object] = {}
        for plugin in glances_plugins:
            try:
                p = stats.get_plugin(plugin)
                if p is not None:
                    payload[plugin] = p.get_raw()
            except Exception:
                continue

        if proc_sampler is not None:
            try:
                payload["processlist"] = proc_sampler.sample()
            except Exception:
                payload["processlist"] = []

        try:
            payload["self_rss"] = int(self_proc.memory_info().rss)
            payload["self_cpu"] = round(
                min(100.0, max(0.0, float(self_proc.cpu_percent(interval=None)) / cpu_count)),
                2,
            )
        except Exception:
            pass

        try:
            sys.stdout.write(json.dumps(payload, default=str) + "\n")
            sys.stdout.flush()
        except BrokenPipeError:
            break

        elapsed = time.monotonic() - t0
        sleep_time = interval - elapsed
        if sleep_time > 0:
            time.sleep(sleep_time)

    try:
        stats.end()
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
