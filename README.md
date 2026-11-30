# Floating Monitor

跨平台桌面系统监控悬浮窗（支持 **Windows** 与 **Linux KDE / GNOME**），基于 **Electron + React + Tailwind CSS**，采集后端通过 **`uv` 隔离安装在项目目录内的 Glances**，随应用自动启停，对系统零侵入。

## 特性

- **项目内隔离依赖**：Python 采集器（Glances）通过 `uv sync` 安装在项目根目录 `.venv/` 中，Node 依赖在 `node_modules/` 中，不污染系统环境。
- **随启随停、无端口模式**：默认通过 `glances --stdout-json` 管道读取数据，只开启你勾选的监控插件（屏蔽进程列表等高耗插件），不占用网络端口；主程序退出即干净销毁子进程。
- **远程监控兼容**：设置面板支持一键切换为 **Glances REST API 模式**（自动兼容 v4 `/api/4` 与 v5 `/api/5`），可在 Windows 悬浮窗里直接监控家里的 Linux 主机或服务器。
- **可自由定制显示项**：CPU、内存、实时网速（自动过滤虚拟网卡或手动指定）、磁盘读写（防 Linux 分区重复统计）、GPU 显卡、硬件温度（支持挑选具体传感器）、本应用自身内存占用、以及纵向模式下的 CPU / 内存占用 Top 5 / Top 10 进程排行。
- **双布局形态**：支持 **横向紧凑长条** 与 **纵向信息卡片** 一键切换，可调背景透明度、紧凑尺寸、迷你波形图、窗口置顶、位置锁定。

---

## 快速开始（Windows & Linux 通用）

前置工具：电脑已安装 [Node.js 20+](https://nodejs.org/) 和 [uv](https://docs.astral.sh/uv/)。

```bash
# 1. 在项目内创建隔离 Python 环境并安装 Glances
uv sync

# 2. 安装前端与 Electron 依赖
npm install

# 3. 启动（构建并运行悬浮窗）
npm start
```

开发模式（支持前端热更新）：

```bash
npm run dev
```

---

## 打包绿色便携版

- **Windows 便携单文件（免安装、不写注册表）**：
  ```bash
  npm run pack:win
  ```
- **Linux AppImage（单文件运行）**：
  ```bash
  npm run pack:linux
  ```

> 便携模式提示：在可执行文件同级目录创建一个空文件 `portable.flag`，配置文件会自动保存在程序同级 `config.local.json`。

---

## Linux（KDE / GNOME）说明

- **X11 会话**：悬浮窗自动置顶、透明无边框并记住坐标。
- **KDE Plasma (Wayland)**：Wayland 默认限制程序主动置顶，推荐使用 KDE 原生窗口规则（零侵入）：
  1. 打开「系统设置 → 窗口管理 → 窗口规则 → 添加新规则」；
  2. 「窗口类（应用程序）」设为完全匹配 `floating-monitor`；
  3. 添加属性：「保持在其他窗口之上（强制：是）」、「跳过任务栏（强制：是）」。
- **GNOME (Wayland)**：可通过窗口菜单或快捷键 `Alt+Space` 开启「总在最前」。
- **硬件温度**：Linux 下 Glances 会自动读取 `/sys/class/hwmon`（CPU、主板、NVMe）和 NVIDIA 显卡温度；Windows 下默认支持 NVIDIA 显卡温度（免管理员权限，零内核驱动）。
