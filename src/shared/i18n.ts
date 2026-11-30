import type { LanguageMode, TempCategory } from './types';

export interface Translations {
  common: {
    settings: string;
    cpu: string;
    mem: string;
    gpu: string;
    vram: string;
    app: string;
    noData: string;
    close: string;
    minimize: string;
  };
  tempCategories: Record<TempCategory, string>;
  widget: {
    switchToDark: string;
    switchToLight: string;
    switchToVertical: string;
    switchToHorizontal: string;
    unlockDrag: string;
    lockPosition: string;
    openSettings: string;
    connecting: string;
    noModulesEnabled: string;
    goEnable: string;
    total: string;
    sessionTotal: string;
    bootTotal: string;
    resetSessionTotals: string;
    netTotalTooltip: (modeLabel: string, rx: string, tx: string, sum: string) => string;
    diskTotalTooltip: (modeLabel: string, r: string, w: string, sum: string) => string;
    tempPeak: string;
    tempTooltip: (label: string, val: string, peak: string, cat: string) => string;
    appTooltip: (
      cpuTotal: string,
      electronCpu: string,
      collectorCpu: string,
      memTotal: string,
      electronMem: string,
      collectorMem: string,
      hasCollector: boolean,
    ) => string;
    appCollectorInline: (mem: string) => string;
    topProcessesTitle: string;
    viewBoth: string;
    viewCpu: string;
    viewMem: string;
    toggleTopCountTitle: string;
    collectingProcesses: string;
    cpuTop: (n: number) => string;
    memTop: (n: number) => string;
    processTooltip: (
      name: string,
      count: number,
      cpu: string,
      mem: string,
      memPct: string,
    ) => string;
  };
  settings: {
    title: string;
    subtitle: string;
    connecting: string;
    tabs: {
      modules: string;
      appearance: string;
      source: string;
      system: string;
    };
    restartCollector: string;
    modulesHeading: string;
    moduleMeta: {
      cpu: { label: string; desc: string };
      mem: { label: string; desc: string };
      network: { label: string; desc: string };
      disk: { label: string; desc: string };
      gpu: { label: string; desc: string };
      temp: { label: string; desc: string };
      appMem: { label: string; desc: string };
      topProcesses: { label: string; desc: string };
    };
    networkInterfaceLabel: string;
    networkAutoOption: string;
    diskDeviceLabel: string;
    diskAllOption: string;
    trafficTotalsTitle: string;
    trafficTotalsDesc: string;
    trafficTotalsToggle: string;
    trafficModeLabel: string;
    trafficModeSession: string;
    trafficModeBoot: string;
    resetTotalsBtn: string;
    tempSectionTitle: string;
    tempSectionDesc: string;
    restoreAuto: string;
    detailedTempLabel: string;
    detailedTempDesc: string;
    noSensorsFound: string;
    topProcessSectionTitle: string;
    topProcessSectionDesc: string;
    switchToVerticalBtn: string;
    topProcessCountLabel: string;
    topProcessViewLabel: string;
    viewBothLabel: string;
    viewCpuOnlyLabel: string;
    viewMemOnlyLabel: string;
    languageHeading: string;
    languageZhDesc: string;
    languageEnDesc: string;
    themeHeading: string;
    themeDarkTitle: string;
    themeDarkDesc: string;
    themeLightTitle: string;
    themeLightDesc: string;
    layoutHeading: string;
    layoutHorizontalTitle: string;
    layoutHorizontalDesc: string;
    layoutVerticalTitle: string;
    layoutVerticalDesc: string;
    opacityLabel: string;
    opacityLow: string;
    opacityHigh: string;
    refreshIntervalLabel: string;
    refreshIntervalDesc: string;
    toggles: {
      alwaysOnTop: { title: string; desc: string };
      locked: { title: string; desc: string };
      compact: { title: string; desc: string };
      showSparklines: { title: string; desc: string };
    };
    resetPositionBtn: string;
    sourceModeHeading: string;
    sourceLocalTitle: string;
    sourceLocalDesc: string;
    sourceApiTitle: string;
    sourceApiDesc: string;
    customPathLabel: string;
    customPathPlaceholder: string;
    currentTarget: (target: string) => string;
    autoDetect: string;
    saveAndApply: string;
    apiUrlLabel: string;
    apiPasswordLabel: string;
    apiPasswordPlaceholder: string;
    apiHint: string;
    saveAndConnect: string;
    platformLabel: string;
    configPathLabel: string;
    loading: string;
    openConfigFolder: string;
    waylandGuideTitle: string;
    copyWmClass: string;
    copiedWmClass: string;
    waylandGuideIntro: string;
    waylandStep1: string;
    waylandStep2Prefix: string;
    waylandStep2Suffix: string;
    waylandStep3: string;
    waylandGnomePrefix: string;
    waylandGnomeText: string;
  };
  tray: {
    tooltip: string;
    hideWidget: string;
    showWidget: string;
    switchLayout: (current: string) => string;
    layoutHorizontal: string;
    layoutVertical: string;
    switchTheme: (current: string) => string;
    themeLight: string;
    themeDark: string;
    switchLanguage: string;
    alwaysOnTop: string;
    lockPosition: string;
    openSettings: string;
    restartCollector: string;
    resetTotals: string;
    resetPosition: string;
    quit: string;
  };
  collector: {
    initializing: string;
    startingLocal: string;
    localRunning: string;
    localNotFound: string;
    localStartFailed: (msg: string) => string;
    localExited: (code: string, detail: string) => string;
    connectingApi: string;
    apiConnected: (ver: number) => string;
    apiFailed: (msg: string) => string;
    apiVersionError: string;
    apiEmptyError: string;
    apiInvalidUrl: string;
  };
}

const zh: Translations = {
  common: {
    settings: '设置',
    cpu: 'CPU',
    mem: '内存',
    gpu: 'GPU',
    vram: '显存',
    app: '本应用',
    noData: '暂无数据',
    close: '关闭设置',
    minimize: '最小化',
  },
  tempCategories: {
    cpu: 'CPU',
    gpu: 'GPU',
    disk: '磁盘',
    other: '主板/其他',
  },
  widget: {
    switchToDark: '切换为深色模式',
    switchToLight: '切换为浅色模式',
    switchToVertical: '切换为纵向卡片',
    switchToHorizontal: '切换为横向长条',
    unlockDrag: '解锁拖动',
    lockPosition: '锁定位置',
    openSettings: '打开设置',
    connecting: '正在连接 Glances 采集器…',
    noModulesEnabled: '未勾选任何监控项',
    goEnable: '去开启',
    total: '总计',
    sessionTotal: '本次累计',
    bootTotal: '开机累计',
    resetSessionTotals: '清零本次累计流量',
    netTotalTooltip: (mode, rx, tx, sum) =>
      `网络${mode}：下载 ${rx} · 上传 ${tx} · 总和 ${sum}`,
    diskTotalTooltip: (mode, r, w, sum) =>
      `磁盘${mode}：读取 ${r} · 写入 ${w} · 总和 ${sum}`,
    tempPeak: '峰',
    tempTooltip: (label, val, peak, cat) => `${label}（${cat}）· 当前 ${val} · 峰值 ${peak}`,
    appTooltip: (cpuTotal, eCpu, cCpu, memTotal, eMem, cMem, hasCollector) =>
      hasCollector
        ? `本应用占用：CPU ${cpuTotal}（界面 ${eCpu} + 采集器 ${cCpu}）· 内存 ${memTotal}（界面 ${eMem} + 采集器 ${cMem}）`
        : `本应用占用：CPU ${cpuTotal} · 内存 ${memTotal}`,
    appCollectorInline: (mem) => `含采集 ${mem}`,
    topProcessesTitle: '进程排行',
    viewBoth: '全',
    viewCpu: 'CPU',
    viewMem: '内存',
    toggleTopCountTitle: '点击切换 Top 5 / Top 10',
    collectingProcesses: '正在采集进程排行…',
    cpuTop: (n) => `CPU Top ${n}`,
    memTop: (n) => `内存 Top ${n}`,
    processTooltip: (name, count, cpu, mem, memPct) =>
      `${name}${count > 1 ? ` (${count} 个进程)` : ''} · CPU ${cpu} · 内存 ${mem} (${memPct})`,
  },
  settings: {
    title: 'Floating Monitor 设置',
    subtitle: 'Windows / Linux (KDE & GNOME) 通用系统悬浮窗',
    connecting: '连接中…',
    tabs: {
      modules: '监控内容',
      appearance: '外观与窗口',
      source: 'Glances 数据源',
      system: '系统与 Wayland',
    },
    restartCollector: '重启采集器',
    modulesHeading: '显示 / 隐藏监控项',
    moduleMeta: {
      cpu: { label: 'CPU 使用率', desc: '实时总占用率与迷你曲线' },
      mem: { label: '内存占用', desc: '内存百分比与已用/总容量' },
      network: { label: '实时网速与流量', desc: '上传 / 下载速率及累计总流量，自动过滤虚拟网卡' },
      disk: { label: '磁盘读写与流量', desc: '实时读写速度及累计读写总量（防分区重复统计）' },
      gpu: { label: 'GPU 显卡', desc: '显卡占用率与显存使用率（NVIDIA 等）' },
      temp: { label: '硬件温度', desc: 'Linux 含 CPU/主板/硬盘/GPU，Windows 含 GPU 温度' },
      appMem: { label: '本应用资源占用', desc: '展示当前悬浮窗与本地采集器自身的 CPU 与内存占用' },
      topProcesses: { label: '进程占用排行', desc: '仅纵向卡片展示 CPU / 内存占用 Top 5 或 Top 10 程序' },
    },
    networkInterfaceLabel: '监控网卡选择',
    networkAutoOption: '自动（合并物理网卡，排除虚拟网卡）',
    diskDeviceLabel: '监控磁盘选择',
    diskAllOption: '全部物理磁盘汇总',
    trafficTotalsTitle: '网络 / 磁盘累计流量统计',
    trafficTotalsDesc: '展示下载+上传、读取+写入的流量总和（数据来自 Glances 累计计数器）',
    trafficTotalsToggle: '显示累计流量',
    trafficModeLabel: '统计基准',
    trafficModeSession: '本次启动累计',
    trafficModeBoot: '自开机累计',
    resetTotalsBtn: '清零本次累计',
    tempSectionTitle: '温度传感器选择与详细视图',
    tempSectionDesc: '全部取消勾选时自动挑选核心温度传感器',
    restoreAuto: '恢复自动',
    detailedTempLabel: '纵向卡片显示全部详细温度（含分类与峰值）',
    detailedTempDesc: '按 CPU / GPU / 磁盘 / 主板展示全部可用传感器及本次最高温度',
    noSensorsFound:
      '当前未检测到可用温度传感器（Linux 下通常开箱即用，含 CPU/磁盘/主板；Windows 下默认支持 NVIDIA 显卡温度，CPU 与磁盘温度受系统权限限制默认不采集）。',
    topProcessSectionTitle: '进程占用排行设置（纵向卡片）',
    topProcessSectionDesc: '按程序名称自动归并多进程，仅在纵向卡片布局下采集和显示',
    switchToVerticalBtn: '切换为纵向卡片',
    topProcessCountLabel: '排行数量',
    topProcessViewLabel: '显示内容',
    viewBothLabel: 'CPU + 内存',
    viewCpuOnlyLabel: '仅 CPU',
    viewMemOnlyLabel: '仅内存',
    languageHeading: '界面语言 / Language',
    languageZhDesc: '简体中文界面',
    languageEnDesc: 'English interface',
    themeHeading: '主题模式',
    themeDarkTitle: '深色模式（Dark）',
    themeDarkDesc: '深蓝磨砂质感，暗色桌面更护眼',
    themeLightTitle: '浅色模式（Light）',
    themeLightDesc: '通透浅白毛玻璃，明亮桌面更清爽',
    layoutHeading: '悬浮窗布局',
    layoutHorizontalTitle: '横向紧凑长条',
    layoutHorizontalDesc: '单行极简，适合置顶于屏幕上下角',
    layoutVerticalTitle: '纵向信息卡片',
    layoutVerticalDesc: '带进度条、累计流量与详细温度，适合贴侧边',
    opacityLabel: '背景不透明度',
    opacityLow: '20%（高透）',
    opacityHigh: '100%（不透明）',
    refreshIntervalLabel: '刷新间隔',
    refreshIntervalDesc: '间隔越长，采集器 CPU 占用越低',
    toggles: {
      alwaysOnTop: { title: '窗口置顶', desc: '保持浮在其他窗口上方' },
      locked: { title: '锁定位置', desc: '防止鼠标误触拖动悬浮窗' },
      compact: { title: '紧凑尺寸', desc: '缩小内边距与字号' },
      showSparklines: { title: '迷你波形图', desc: '在 CPU / 内存 / GPU 旁显示趋势线' },
    },
    resetPositionBtn: '重置悬浮窗到右上角',
    sourceModeHeading: '采集模式',
    sourceLocalTitle: '本机无端口模式（推荐）',
    sourceLocalDesc: '自动启动项目内 .venv 的 Glances，通过 stdout 管道传数据，不开端口、退出即关闭。',
    sourceApiTitle: 'REST API 模式（本机 / 远程）',
    sourceApiDesc: '连接已运行的 Glances 服务（如 Linux 主机的 61208 端口），自动兼容 v4 / v5。',
    customPathLabel: '自定义 Python / Glances 路径（留空则自动探测项目 .venv 与 PATH）',
    customPathPlaceholder: '例如 .venv/Scripts/python.exe 或 /usr/bin/glances',
    currentTarget: (target) => `当前使用：${target}`,
    autoDetect: '自动检测',
    saveAndApply: '保存并应用',
    apiUrlLabel: 'Glances 服务地址',
    apiPasswordLabel: '访问密码（可选，若服务端启用了 --password）',
    apiPasswordPlaceholder: '无密码可留空',
    apiHint: '服务端启动示例：glances -w --disable-webui',
    saveAndConnect: '保存并连接',
    platformLabel: '当前运行平台',
    configPathLabel: '配置文件路径',
    loading: '加载中…',
    openConfigFolder: '打开配置目录',
    waylandGuideTitle: 'Linux KDE Plasma (Wayland) 零侵入置顶指南',
    copyWmClass: '复制类名: floating-monitor',
    copiedWmClass: '已复制类名',
    waylandGuideIntro:
      'Wayland 协议默认禁止应用自己强行置顶或固定屏幕绝对坐标。在 KDE Plasma 上无需安装任何插件，用系统原生窗口规则即可完美生效：',
    waylandStep1: '打开 KDE「系统设置」→「窗口管理」→「窗口规则」→「添加新规则」。',
    waylandStep2Prefix: '「窗口类（应用程序）」设为完全匹配 ',
    waylandStep2Suffix: '。',
    waylandStep3:
      '点击「添加属性」，勾选「保持在其他窗口之上（强制：是）」、「跳过任务栏（强制：是）」及「在所有虚拟桌面显示（强制：是）」。',
    waylandGnomePrefix: 'GNOME (Wayland)',
    waylandGnomeText:
      '：可右键悬浮窗标题/使用快捷键（如 Alt+Space）勾选「总在最前」；若在 Linux X11 或 Windows 下，程序会自动置顶并记忆位置，无需额外操作。',
  },
  tray: {
    tooltip: 'Floating Monitor - 系统悬浮监控',
    hideWidget: '隐藏悬浮窗',
    showWidget: '显示悬浮窗',
    switchLayout: (current) => `切换布局（当前：${current}）`,
    layoutHorizontal: '横向条',
    layoutVertical: '纵向卡',
    switchTheme: (current) => `切换主题（当前：${current}）`,
    themeLight: '浅色',
    themeDark: '深色',
    switchLanguage: 'Language: English / 中文',
    alwaysOnTop: '窗口置顶',
    lockPosition: '锁定位置',
    openSettings: '打开设置…',
    restartCollector: '重启采集器',
    resetTotals: '清零本次累计流量',
    resetPosition: '重置窗口位置',
    quit: '退出',
  },
  collector: {
    initializing: '初始化中…',
    startingLocal: '正在启动本机 Glances 采集器…',
    localRunning: '本机 Glances 运行中（无端口管道模式）',
    localNotFound: '未找到 Python/Glances，请在项目目录运行 uv sync',
    localStartFailed: (msg) => `无法启动 Glances: ${msg}`,
    localExited: (code, detail) => `Glances 进程已退出 [${code}]${detail}，即将重试…`,
    connectingApi: '正在连接 Glances REST API…',
    apiConnected: (ver) => `已连接 Glances API v${ver}`,
    apiFailed: (msg) => `连接失败: ${msg}`,
    apiVersionError: '无法访问 /api/4 或 /api/5，请确认 Glances 已以 -w/-s 模式运行',
    apiEmptyError: '接口返回为空，连接可能已断开',
    apiInvalidUrl: '无效的 Glances 地址，仅支持 http:// 或 https://',
  },
};

const en: Translations = {
  common: {
    settings: 'Settings',
    cpu: 'CPU',
    mem: 'RAM',
    gpu: 'GPU',
    vram: 'VRAM',
    app: 'App',
    noData: 'No data',
    close: 'Close Settings',
    minimize: 'Minimize',
  },
  tempCategories: {
    cpu: 'CPU',
    gpu: 'GPU',
    disk: 'Disk',
    other: 'System',
  },
  widget: {
    switchToDark: 'Switch to Dark Theme',
    switchToLight: 'Switch to Light Theme',
    switchToVertical: 'Switch to Vertical Card',
    switchToHorizontal: 'Switch to Horizontal Bar',
    unlockDrag: 'Unlock Position',
    lockPosition: 'Lock Position',
    openSettings: 'Open Settings',
    connecting: 'Connecting to Glances collector…',
    noModulesEnabled: 'No metrics enabled',
    goEnable: 'Enable',
    total: 'Sum',
    sessionTotal: 'Session',
    bootTotal: 'Since Boot',
    resetSessionTotals: 'Reset session traffic counters',
    netTotalTooltip: (mode, rx, tx, sum) =>
      `Network (${mode}): Down ${rx} · Up ${tx} · Total ${sum}`,
    diskTotalTooltip: (mode, r, w, sum) =>
      `Disk I/O (${mode}): Read ${r} · Write ${w} · Total ${sum}`,
    tempPeak: 'Peak',
    tempTooltip: (label, val, peak, cat) => `${label} (${cat}) · Now ${val} · Peak ${peak}`,
    appTooltip: (cpuTotal, eCpu, cCpu, memTotal, eMem, cMem, hasCollector) =>
      hasCollector
        ? `App Usage: CPU ${cpuTotal} (UI ${eCpu} + Collector ${cCpu}) · RAM ${memTotal} (UI ${eMem} + Collector ${cMem})`
        : `App Usage: CPU ${cpuTotal} · RAM ${memTotal}`,
    appCollectorInline: (mem) => `incl. ${mem}`,
    topProcessesTitle: 'Top Processes',
    viewBoth: 'All',
    viewCpu: 'CPU',
    viewMem: 'RAM',
    toggleTopCountTitle: 'Click to toggle Top 5 / Top 10',
    collectingProcesses: 'Sampling top processes…',
    cpuTop: (n) => `CPU Top ${n}`,
    memTop: (n) => `RAM Top ${n}`,
    processTooltip: (name, count, cpu, mem, memPct) =>
      `${name}${count > 1 ? ` (${count} procs)` : ''} · CPU ${cpu} · RAM ${mem} (${memPct})`,
  },
  settings: {
    title: 'Floating Monitor Settings',
    subtitle: 'Cross-platform floating system monitor for Windows & Linux (KDE / GNOME)',
    connecting: 'Connecting…',
    tabs: {
      modules: 'Metrics',
      appearance: 'Appearance',
      source: 'Glances Source',
      system: 'System & Wayland',
    },
    restartCollector: 'Restart Collector',
    modulesHeading: 'Show / Hide Metrics',
    moduleMeta: {
      cpu: { label: 'CPU Usage', desc: 'Total CPU utilization and mini sparkline' },
      mem: { label: 'Memory', desc: 'RAM percentage and used / total capacity' },
      network: {
        label: 'Network Speed & Total',
        desc: 'Live upload/download speed and cumulative traffic totals',
      },
      disk: {
        label: 'Disk I/O & Total',
        desc: 'Live read/write speed and cumulative I/O totals (partition-deduped)',
      },
      gpu: { label: 'GPU', desc: 'GPU utilization and VRAM usage (NVIDIA, etc.)' },
      temp: {
        label: 'Temperatures',
        desc: 'CPU/Board/Disk/GPU on Linux; NVIDIA GPU on Windows',
      },
      appMem: {
        label: 'App Self Usage',
        desc: 'CPU and memory footprint of this widget and local collector',
      },
      topProcesses: {
        label: 'Top Processes',
        desc: 'Top 5 / Top 10 programs by CPU & RAM (vertical card only)',
      },
    },
    networkInterfaceLabel: 'Network Interface',
    networkAutoOption: 'Auto (physical interfaces, exclude virtual)',
    diskDeviceLabel: 'Disk Device',
    diskAllOption: 'All physical disks combined',
    trafficTotalsTitle: 'Cumulative Network & Disk Traffic',
    trafficTotalsDesc:
      'Display total bytes transferred (Download+Upload & Read+Write) from Glances counters',
    trafficTotalsToggle: 'Show Totals',
    trafficModeLabel: 'Counter Basis',
    trafficModeSession: 'Since App Start',
    trafficModeBoot: 'Since System Boot',
    resetTotalsBtn: 'Reset Session Totals',
    tempSectionTitle: 'Temperature Sensors & Detail Mode',
    tempSectionDesc: 'Leave all unchecked to automatically pick primary sensors',
    restoreAuto: 'Reset to Auto',
    detailedTempLabel: 'Detailed temperature list in vertical card (categories + peak)',
    detailedTempDesc:
      'Show all available CPU / GPU / Disk / System sensors with session peak temperature',
    noSensorsFound:
      'No temperature sensors detected (Linux usually works out-of-the-box for CPU/Disk/Board; Windows supports NVIDIA GPU by default while CPU/Disk temps require elevated OS access).',
    topProcessSectionTitle: 'Top Processes Settings (Vertical Card)',
    topProcessSectionDesc:
      'Groups multi-process apps by name; collected and shown only in vertical layout',
    switchToVerticalBtn: 'Switch to Vertical',
    topProcessCountLabel: 'Count',
    topProcessViewLabel: 'View',
    viewBothLabel: 'CPU + RAM',
    viewCpuOnlyLabel: 'CPU Only',
    viewMemOnlyLabel: 'RAM Only',
    languageHeading: 'Language / 界面语言',
    languageZhDesc: '简体中文界面',
    languageEnDesc: 'English interface',
    themeHeading: 'Theme',
    themeDarkTitle: 'Dark Mode',
    themeDarkDesc: 'Deep frosted slate for dark desktops',
    themeLightTitle: 'Light Mode',
    themeLightDesc: 'Clean frosted glass for bright desktops',
    layoutHeading: 'Widget Layout',
    layoutHorizontalTitle: 'Horizontal Compact Bar',
    layoutHorizontalDesc: 'Single-line bar ideal for screen top or bottom edge',
    layoutVerticalTitle: 'Vertical Info Card',
    layoutVerticalDesc: 'Progress bars, traffic totals, detailed temps & top processes',
    opacityLabel: 'Background Opacity',
    opacityLow: '20% (Translucent)',
    opacityHigh: '100% (Opaque)',
    refreshIntervalLabel: 'Refresh Interval',
    refreshIntervalDesc: 'Longer intervals reduce collector CPU usage',
    toggles: {
      alwaysOnTop: { title: 'Always on Top', desc: 'Keep widget above other windows' },
      locked: { title: 'Lock Position', desc: 'Prevent accidental dragging' },
      compact: { title: 'Compact Size', desc: 'Tighter padding and smaller font' },
      showSparklines: { title: 'Mini Sparklines', desc: 'Show trend graphs next to CPU / RAM / GPU' },
    },
    resetPositionBtn: 'Reset Widget to Top-Right',
    sourceModeHeading: 'Collector Mode',
    sourceLocalTitle: 'Local Zero-Port Pipe (Recommended)',
    sourceLocalDesc:
      'Launches project-local .venv Glances over stdout pipe. No open ports; exits with app.',
    sourceApiTitle: 'REST API Mode (Local / Remote)',
    sourceApiDesc:
      'Connect to a running Glances server (e.g., Linux host on port 61208). Supports v4 & v5.',
    customPathLabel: 'Custom Python / Glances Path (blank = auto-detect .venv & PATH)',
    customPathPlaceholder: 'e.g. .venv/Scripts/python.exe or /usr/bin/glances',
    currentTarget: (target) => `Active: ${target}`,
    autoDetect: 'Auto-detect',
    saveAndApply: 'Save & Apply',
    apiUrlLabel: 'Glances Server URL',
    apiPasswordLabel: 'Password (optional, if server uses --password)',
    apiPasswordPlaceholder: 'Leave blank if no password',
    apiHint: 'Server example: glances -w --disable-webui',
    saveAndConnect: 'Save & Connect',
    platformLabel: 'Platform',
    configPathLabel: 'Config File Path',
    loading: 'Loading…',
    openConfigFolder: 'Open Config Folder',
    waylandGuideTitle: 'Linux KDE Plasma (Wayland) Zero-Invasion Pin Guide',
    copyWmClass: 'Copy WMClass: floating-monitor',
    copiedWmClass: 'Copied WMClass',
    waylandGuideIntro:
      'Wayland restricts apps from forcing always-on-top or absolute coordinates. On KDE Plasma, native Window Rules work cleanly without any plugins:',
    waylandStep1: 'Open KDE System Settings → Window Management → Window Rules → Add New.',
    waylandStep2Prefix: 'Set "Window class (application)" to Exact Match ',
    waylandStep2Suffix: '.',
    waylandStep3:
      'Add properties: "Keep above other windows (Force: Yes)", "Skip taskbar (Force: Yes)", and "Virtual desktops (Force: All Desktops)".',
    waylandGnomePrefix: 'GNOME (Wayland)',
    waylandGnomeText:
      ': Use the window menu (e.g. Alt+Space) and enable "Always on Top". On Linux X11 and Windows, pinning and position memory work automatically.',
  },
  tray: {
    tooltip: 'Floating Monitor - System Monitor',
    hideWidget: 'Hide Widget',
    showWidget: 'Show Widget',
    switchLayout: (current) => `Switch Layout (${current})`,
    layoutHorizontal: 'Horizontal',
    layoutVertical: 'Vertical',
    switchTheme: (current) => `Switch Theme (${current})`,
    themeLight: 'Light',
    themeDark: 'Dark',
    switchLanguage: 'Language: 中文 / English',
    alwaysOnTop: 'Always on Top',
    lockPosition: 'Lock Position',
    openSettings: 'Settings…',
    restartCollector: 'Restart Collector',
    resetTotals: 'Reset Session Traffic Totals',
    resetPosition: 'Reset Widget Position',
    quit: 'Quit',
  },
  collector: {
    initializing: 'Initializing…',
    startingLocal: 'Starting local Glances collector…',
    localRunning: 'Local Glances running (zero-port pipe)',
    localNotFound: 'Python/Glances not found. Run `uv sync` in the project directory.',
    localStartFailed: (msg) => `Failed to start Glances: ${msg}`,
    localExited: (code, detail) => `Glances exited [${code}]${detail}, retrying…`,
    connectingApi: 'Connecting to Glances REST API…',
    apiConnected: (ver) => `Connected to Glances API v${ver}`,
    apiFailed: (msg) => `Connection failed: ${msg}`,
    apiVersionError: 'Cannot reach /api/4 or /api/5. Ensure Glances is running with -w/-s.',
    apiEmptyError: 'Empty response from server; connection may have dropped.',
    apiInvalidUrl: 'Invalid Glances URL; only http:// and https:// are supported.',
  },
};

export function getTranslations(lang: LanguageMode): Translations {
  return lang === 'zh' ? zh : en;
}
