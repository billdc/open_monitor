"""Lightweight offline JSON streaming bridge over the installed Glances library.

Works around an upstream Glances 4.5.x bug where `--stdout-json` exits after one
frame because GlancesStdoutJson.update() returns True (interpreted as exit key).
Also disables PyPI update checks for 100% offline operation.
"""

from __future__ import annotations

import argparse
import json
import signal
import sys
import time
from types import SimpleNamespace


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

    plugins = [p.strip() for p in ns.plugins.split(",") if p.strip()]
    if not plugins:
        plugins = ["cpu"]
    interval = max(0.5, float(ns.interval))

    running = True

    def handle_stop(_signum, _frame):
        nonlocal running
        running = False

    signal.signal(signal.SIGINT, handle_stop)
    signal.signal(signal.SIGTERM, handle_stop)

    config, g_args = build_glances_args(plugins, interval)

    from glances.stats import GlancesStats

    stats = GlancesStats(config=config, args=g_args)
    # Prime baseline counters for network/disk rates
    stats.update()
    time.sleep(min(0.4, interval))

    while running:
        t0 = time.monotonic()
        for plugin in plugins:
            p = stats.get_plugin(plugin)
            if p is not None and hasattr(p, "refresh_timer"):
                p.refresh_timer.set(0)
        stats.update()

        payload: dict[str, object] = {}
        for plugin in plugins:
            try:
                p = stats.get_plugin(plugin)
                if p is not None:
                    payload[plugin] = p.get_raw()
            except Exception:
                continue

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
