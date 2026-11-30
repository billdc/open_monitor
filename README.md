# Floating Monitor

A lightweight, cross-platform floating desktop system monitor for **Windows** and **Linux (KDE / GNOME)**, built with **Electron + React + Tailwind CSS** and powered by an isolated project-local **Glances** collector via `uv`.

## Features

- **Isolated, Zero-Pollution Dependencies**: Python collector (`Glances`) runs inside a project-local `.venv/` managed by `uv sync`; Node dependencies stay in `node_modules/`.
- **Zero-Port Local Pipe Mode**: Streams JSON directly from Glances over `stdout` with only your enabled plugins active—no open network ports, 100% offline (`--disable-check-update`), and clean child-process teardown on exit.
- **Remote Monitoring Ready**: Switch to **Glances REST API mode** (auto-detects `/api/4` and `/api/5`) to monitor a remote Linux host or home server directly from your desktop widget.
- **Customizable Metrics**:
  - **CPU & Memory**: Real-time utilization, used/total capacity, and mini sparklines.
  - **Network Speed & Cumulative Totals**: Live download/upload rates (auto-excluding virtual adapters or pinned to a specific NIC) plus cumulative traffic totals (**Since App Start** with one-click reset, or **Since System Boot**).
  - **Disk I/O & Cumulative Totals**: Live read/write rates (deduplicating Linux partitions) plus cumulative read/write totals.
  - **GPU**: Utilization, VRAM usage, and temperature (NVIDIA via `nvidia-ml-py`, etc.).
  - **Hardware Temperatures**: Sensor picker and optional **Detailed Temperature View** (grouped by CPU / GPU / Disk / System with session peak temperatures).
  - **App Self Usage**: Monitors both CPU and memory footprint of Floating Monitor itself (Electron UI + local Python collector).
  - **Top Processes**: Top 5 / Top 10 programs by CPU and/or RAM in vertical card mode (grouped by application name).
- **Dual Layouts, Themes & Bilingual UI**: Switch between **Horizontal Compact Bar** and **Vertical Info Card**, **Dark / Light** frosted themes, **English / 简体中文** interface, adjustable opacity, compact mode, always-on-top, and position lock.

---

## Quick Start (Windows & Linux)

Prerequisites: [Node.js 20+](https://nodejs.org/) and [uv](https://docs.astral.sh/uv/).

```bash
# 1. Create the isolated Python environment and install Glances
uv sync

# 2. Install frontend and Electron dependencies
npm install

# 3. Build and start the floating widget
npm start
```

Development mode (with Vite HMR):

```bash
npm run dev
```

---

## Packaging Portable Builds

- **Windows Portable Executable** (no installer, no registry writes):
  ```bash
  npm run pack:win
  ```
- **Linux AppImage**:
  ```bash
  npm run pack:linux
  ```

> **Portable Config Tip**: Create an empty file named `portable.flag` next to the executable to store settings locally in `config.local.json` instead of the OS user data directory.

---

## Linux (KDE / GNOME) Notes

- **X11**: Always-on-top, frameless transparency, and position persistence work out of the box.
- **KDE Plasma (Wayland)**: Wayland restricts apps from forcing always-on-top programmatically. Use KDE's built-in Window Rules (no plugins needed):
  1. Open **System Settings → Window Management → Window Rules → Add New**.
  2. Set **Window class (application)** to Exact Match `floating-monitor`.
  3. Add properties: **Keep above other windows (Force: Yes)**, **Skip taskbar (Force: Yes)**, and **Virtual desktops (Force: All Desktops)**.
- **GNOME (Wayland)**: Use the window menu (e.g. `Alt+Space`) and enable **Always on Top**.

---

## Hardware Temperatures Notes

- **Linux**: Glances reads `/sys/class/hwmon` via `psutil.sensors_temperatures()` out of the box, providing detailed **CPU (Package & per-core)**, **NVMe/SSD disk**, **motherboard**, and **GPU** temperatures. Enabling **Detailed Temperature View** in Settings displays all available sensors with category badges and session peaks.
- **Windows**: Runs with **standard user privileges and zero kernel drivers**. NVIDIA GPU temperature works out of the box. Windows does not expose CPU core temperatures or NVMe SMART temperatures to non-admin userland without a privileged kernel driver or helper (e.g., LibreHardwareMonitor).

---

## Privacy & Security

- **100% Offline by Default**: Local pipe mode opens no ports and makes no outbound network requests (Glances PyPI update checks are disabled).
- **Electron Sandboxing**: Renderer windows run with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- **No Telemetry**: All settings stay strictly on your local machine.
