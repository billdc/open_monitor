import React, { useEffect, useState } from 'react';
import {
  Activity,
  AppWindow,
  Check,
  Columns2,
  Copy,
  Cpu,
  FolderOpen,
  HardDrive,
  Info,
  ListOrdered,
  MemoryStick,
  Minus,
  Moon,
  Network,
  RefreshCw,
  Rows2,
  Server,
  Sliders,
  Sun,
  Thermometer,
  X,
} from 'lucide-react';
import { formatTemp } from '../shared/format';
import {
  DEFAULT_CONFIG,
  type CollectorStatus,
  type EnabledModules,
  type MetricsSnapshot,
  type MonitorConfig,
} from '../shared/types';

type TabKey = 'modules' | 'appearance' | 'source' | 'system';

const MODULE_META: {
  key: keyof EnabledModules;
  label: string;
  desc: string;
  darkIcon: React.ReactNode;
  lightIcon: React.ReactNode;
}[] = [
  {
    key: 'cpu',
    label: 'CPU 使用率',
    desc: '实时总占用率与迷你曲线',
    darkIcon: <Cpu className="h-4 w-4 text-sky-400" />,
    lightIcon: <Cpu className="h-4 w-4 text-sky-600" />,
  },
  {
    key: 'mem',
    label: '内存占用',
    desc: '内存百分比与已用/总容量',
    darkIcon: <MemoryStick className="h-4 w-4 text-violet-400" />,
    lightIcon: <MemoryStick className="h-4 w-4 text-violet-600" />,
  },
  {
    key: 'network',
    label: '实时网速',
    desc: '上传 / 下载速率，自动过滤虚拟网卡',
    darkIcon: <Network className="h-4 w-4 text-emerald-400" />,
    lightIcon: <Network className="h-4 w-4 text-emerald-600" />,
  },
  {
    key: 'disk',
    label: '磁盘读写',
    desc: '实时读取 / 写入速度（防分区重复统计）',
    darkIcon: <HardDrive className="h-4 w-4 text-amber-400" />,
    lightIcon: <HardDrive className="h-4 w-4 text-amber-600" />,
  },
  {
    key: 'gpu',
    label: 'GPU 显卡',
    desc: '显卡占用率与显存使用率（NVIDIA 等）',
    darkIcon: <Activity className="h-4 w-4 text-teal-400" />,
    lightIcon: <Activity className="h-4 w-4 text-teal-600" />,
  },
  {
    key: 'temp',
    label: '硬件温度',
    desc: 'Linux 含 CPU/主板/硬盘/GPU，Windows 含 GPU 温度',
    darkIcon: <Thermometer className="h-4 w-4 text-orange-400" />,
    lightIcon: <Thermometer className="h-4 w-4 text-orange-600" />,
  },
  {
    key: 'appMem',
    label: '本应用内存',
    desc: '展示当前悬浮窗与本地采集器自身占用的内存大小',
    darkIcon: <AppWindow className="h-4 w-4 text-indigo-400" />,
    lightIcon: <AppWindow className="h-4 w-4 text-indigo-600" />,
  },
  {
    key: 'topProcesses',
    label: '进程占用排行',
    desc: '仅纵向卡片展示 CPU / 内存占用 Top 5 或 Top 10 程序',
    darkIcon: <ListOrdered className="h-4 w-4 text-sky-400" />,
    lightIcon: <ListOrdered className="h-4 w-4 text-sky-600" />,
  },
];

export const SettingsApp: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('modules');
  const [config, setConfig] = useState<MonitorConfig>(DEFAULT_CONFIG);
  const [status, setStatus] = useState<CollectorStatus | null>(null);
  const [metrics, setMetrics] = useState<MetricsSnapshot | null>(null);
  const [configPath, setConfigPath] = useState('');
  const [copied, setCopied] = useState(false);

  const [apiUrlDraft, setApiUrlDraft] = useState(DEFAULT_CONFIG.source.apiUrl);
  const [apiPasswordDraft, setApiPasswordDraft] = useState(DEFAULT_CONFIG.source.apiPassword);
  const [glancesPathDraft, setGlancesPathDraft] = useState(DEFAULT_CONFIG.source.glancesPath);

  useEffect(() => {
    const api = window.monitorAPI;
    if (!api) return;
    let active = true;

    void api.getConfig().then((cfg) => {
      if (!active || !cfg) return;
      setConfig(cfg);
      setApiUrlDraft(cfg.source.apiUrl);
      setApiPasswordDraft(cfg.source.apiPassword);
      setGlancesPathDraft(cfg.source.glancesPath);
    });
    void api.getStatus().then((st) => active && st && setStatus(st));
    void api.getLatestMetrics().then((m) => active && m && setMetrics(m));
    void api.getConfigPath().then((p) => active && setConfigPath(p));

    const offCfg = api.onConfig((cfg) => setConfig(cfg));
    const offSt = api.onStatus((st) => setStatus(st));
    const offM = api.onMetrics((m) => setMetrics(m));

    return () => {
      active = false;
      offCfg();
      offSt();
      offM();
    };
  }, []);

  const isLight = config.theme === 'light';

  const patchConfig = (patch: Partial<MonitorConfig>) => {
    void window.monitorAPI?.updateConfig(patch);
  };

  const toggleModule = (key: keyof EnabledModules) => {
    patchConfig({
      modules: {
        ...config.modules,
        [key]: !config.modules[key],
      },
    });
  };

  const toggleSensor = (id: string) => {
    const current = config.selectedSensors;
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    patchConfig({ selectedSensors: next });
  };

  const applySourceSettings = () => {
    patchConfig({
      source: {
        ...config.source,
        apiUrl: apiUrlDraft.trim() || 'http://127.0.0.1:61208',
        apiPassword: apiPasswordDraft,
        glancesPath: glancesPathDraft.trim(),
      },
    });
  };

  const copyWmClass = async () => {
    try {
      await navigator.clipboard.writeText('floating-monitor');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  // Theme tokens for settings UI
  const ui = isLight
    ? {
        page: 'bg-slate-50 text-slate-900',
        header: 'border-slate-200 bg-white',
        sidebar: 'border-slate-200 bg-slate-100/70',
        card: 'border-slate-200 bg-white shadow-2xs',
        subCard: 'border-slate-200 bg-slate-50',
        subCardActive: 'border-sky-500/60 bg-sky-50 text-slate-900',
        subCardIdle: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300',
        title: 'text-slate-900',
        heading: 'text-slate-800',
        muted: 'text-slate-500',
        divider: 'border-slate-200',
        navActive: 'bg-sky-500/12 text-sky-700 ring-1 ring-sky-500/30',
        navIdle: 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900',
        btnSecondary:
          'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900',
        input:
          'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-500',
        chipIdle: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
        sensorActive: 'border-orange-400 bg-orange-50 text-orange-800',
        sensorIdle: 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300',
        code: 'bg-slate-200 text-sky-700',
        toggleOff: 'bg-slate-300',
        accentText: 'text-sky-600',
      }
    : {
        page: 'bg-slate-950 text-slate-100',
        header: 'border-white/10 bg-slate-900/80',
        sidebar: 'border-white/10 bg-slate-900/40',
        card: 'border-white/10 bg-slate-900/60',
        subCard: 'border-white/10 bg-slate-950/50',
        subCardActive: 'border-sky-500/50 bg-sky-500/10 text-white',
        subCardIdle: 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/20',
        title: 'text-white',
        heading: 'text-slate-200',
        muted: 'text-slate-400',
        divider: 'border-white/10',
        navActive: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
        navIdle: 'text-slate-300 hover:bg-white/5 hover:text-white',
        btnSecondary: 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10',
        input:
          'border-white/15 bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:border-sky-400',
        chipIdle: 'bg-slate-800 text-slate-300 hover:bg-slate-700',
        sensorActive: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
        sensorIdle: 'border-white/10 bg-slate-950/70 text-slate-300 hover:border-white/25',
        code: 'bg-slate-800 text-sky-300',
        toggleOff: 'bg-slate-700',
        accentText: 'text-sky-300',
      };

  const statusColor =
    status?.state === 'connected'
      ? isLight
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : status?.state === 'error'
        ? isLight
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : isLight
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

  const statusDot =
    status?.state === 'connected'
      ? 'bg-emerald-500'
      : status?.state === 'error'
        ? 'bg-rose-500'
        : 'bg-amber-400 animate-pulse';

  const useCssDrag = status?.displayServer === 'wayland';

  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (useCssDrag || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;

    const startX = e.screenX;
    const startY = e.screenY;
    window.monitorAPI?.startWidgetDrag();

    const onMove = (ev: MouseEvent) => {
      if ((ev.buttons & 1) === 0) {
        cleanup();
        return;
      }
      window.monitorAPI?.moveWidgetDrag(ev.screenX - startX, ev.screenY - startY);
    };
    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('blur', cleanup);
      window.monitorAPI?.endWidgetDrag();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('blur', cleanup);
  };

  return (
    <div className="h-screen w-screen p-1.5 bg-transparent">
      <div
        className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border shadow-2xl transition-colors duration-150 ${ui.page} ${ui.divider}`}
      >
        {/* Custom frameless title bar */}
        <header
          onMouseDown={handleHeaderMouseDown}
          className={`${useCssDrag ? 'drag-region' : 'no-drag cursor-grab active:cursor-grabbing'} flex items-center justify-between border-b px-5 py-3 ${ui.header}`}
        >
          <div>
            <h1 className={`text-sm font-semibold tracking-tight ${ui.title}`}>
              Floating Monitor 设置
            </h1>
            <p className={`text-[11px] ${ui.muted}`}>
              Windows / Linux (KDE &amp; GNOME) 通用系统悬浮窗
            </p>
          </div>
          <div className="no-drag flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] ${statusColor}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span className="max-w-[200px] truncate">{status?.message ?? '连接中…'}</span>
            </div>
            <button
              type="button"
              onClick={() => void window.monitorAPI?.minimizeSettings()}
              title="最小化"
              className={`cursor-pointer rounded-lg p-1.5 transition-colors ${ui.navIdle}`}
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void window.monitorAPI?.closeSettings()}
              title="关闭设置"
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className={`flex w-44 shrink-0 flex-col gap-1 border-r p-3 ${ui.sidebar}`}>
          {(
            [
              ['modules', '监控内容', <Cpu className="h-4 w-4" key="m" />],
              ['appearance', '外观与窗口', <Sliders className="h-4 w-4" key="a" />],
              ['source', 'Glances 数据源', <Server className="h-4 w-4" key="s" />],
              ['system', '系统与 Wayland', <Info className="h-4 w-4" key="i" />],
            ] as const
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                tab === key ? ui.navActive : ui.navIdle
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}

          <div className={`mt-auto pt-3 border-t flex flex-col gap-1.5 ${ui.divider}`}>
            <button
              type="button"
              onClick={() => void window.monitorAPI?.restartCollector()}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs ${ui.btnSecondary}`}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重启采集器
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'modules' && (
            <div className="flex flex-col gap-5">
              <section>
                <h2 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${ui.muted}`}>
                  显示 / 隐藏监控项
                </h2>
                <div className="grid grid-cols-2 gap-2.5">
                  {MODULE_META.map((item) => {
                    const enabled = config.modules[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleModule(item.key)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                          enabled
                            ? ui.subCardActive
                            : `${ui.card} opacity-65 hover:opacity-90`
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isLight ? item.lightIcon : item.darkIcon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-semibold ${ui.title}`}>
                              {item.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                                enabled ? 'bg-sky-500 justify-end' : `${ui.toggleOff} justify-start`
                              }`}
                            >
                              <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                            </span>
                          </div>
                          <p className={`mt-1 text-[11px] leading-snug ${ui.muted}`}>
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="grid grid-cols-2 gap-3">
                <div className={`rounded-xl border p-3.5 ${ui.card}`}>
                  <label className={`block text-xs font-medium mb-1.5 ${ui.heading}`}>
                    监控网卡选择
                  </label>
                  <select
                    value={config.networkInterface}
                    onChange={(e) => patchConfig({ networkInterface: e.target.value })}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${ui.input}`}
                  >
                    <option value="auto">自动（合并物理网卡，排除虚拟网卡）</option>
                    {(metrics?.network?.allInterfaces ?? []).map((iface) => (
                      <option key={iface} value={iface}>
                        {iface}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={`rounded-xl border p-3.5 ${ui.card}`}>
                  <label className={`block text-xs font-medium mb-1.5 ${ui.heading}`}>
                    监控磁盘选择
                  </label>
                  <select
                    value={config.diskDevice}
                    onChange={(e) => patchConfig({ diskDevice: e.target.value })}
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${ui.input}`}
                  >
                    <option value="all">全部物理磁盘汇总</option>
                    {(metrics?.disk?.allDisks ?? []).map((disk) => (
                      <option key={disk} value={disk}>
                        {disk}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              <section className={`rounded-xl border p-3.5 ${ui.card}`}>
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h3 className={`text-xs font-medium ${ui.heading}`}>温度传感器选择</h3>
                    <p className={`text-[11px] ${ui.muted}`}>
                      全部取消勾选时自动挑选核心温度传感器
                    </p>
                  </div>
                  {config.selectedSensors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => patchConfig({ selectedSensors: [] })}
                      className={`text-[11px] hover:underline ${ui.accentText}`}
                    >
                      恢复自动
                    </button>
                  )}
                </div>

                {(metrics?.sensors ?? []).length === 0 ? (
                  <p className={`rounded-lg border px-3 py-2 text-[11px] ${ui.subCard} ${ui.muted}`}>
                    当前未检测到可用温度传感器（Linux 下通常开箱即用；Windows 下支持 NVIDIA 显卡温度，CPU 温度因系统限制默认不采集）。
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(metrics?.sensors ?? []).map((s) => {
                      const active = config.selectedSensors.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSensor(s.id)}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                            active ? ui.sensorActive : ui.sensorIdle
                          }`}
                        >
                          <span>{s.label}</span>
                          <span className={`tabular-nums text-[11px] ${ui.muted}`}>
                            {formatTemp(s.value)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className={`rounded-xl border p-3.5 flex flex-col gap-3 ${ui.card}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className={`text-xs font-medium ${ui.heading}`}>进程占用排行设置（纵向卡片）</h3>
                    <p className={`text-[11px] ${ui.muted}`}>
                      按程序名称自动归并多进程，仅在纵向卡片布局下采集和显示
                    </p>
                  </div>
                  {config.layout === 'horizontal' && (
                    <button
                      type="button"
                      onClick={() => patchConfig({ layout: 'vertical' })}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium ${ui.btnSecondary}`}
                    >
                      切换为纵向卡片
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs ${ui.muted}`}>排行数量</span>
                    <div className="flex gap-1.5">
                      {([5, 10] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => patchConfig({ topProcessCount: n })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                            config.topProcessCount === n
                              ? 'bg-sky-500 text-white'
                              : ui.chipIdle
                          }`}
                        >
                          Top {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-xs ${ui.muted}`}>显示内容</span>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['both', 'CPU + 内存'],
                          ['cpu', '仅 CPU'],
                          ['mem', '仅内存'],
                        ] as const
                      ).map(([view, label]) => (
                        <button
                          key={view}
                          type="button"
                          onClick={() => patchConfig({ topProcessView: view })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                            config.topProcessView === view
                              ? 'bg-sky-500 text-white'
                              : ui.chipIdle
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="flex flex-col gap-4">
              {/* Theme selector */}
              <section className={`rounded-xl border p-4 ${ui.card}`}>
                <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>主题模式</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => patchConfig({ theme: 'dark' })}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      config.theme === 'dark' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <Moon className="h-5 w-5 text-sky-400" />
                    <div>
                      <div className="text-xs font-semibold">深色模式（Dark）</div>
                      <div className={`text-[11px] ${ui.muted}`}>深蓝磨砂质感，暗色桌面更护眼</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ theme: 'light' })}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      config.theme === 'light' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <Sun className="h-5 w-5 text-amber-500" />
                    <div>
                      <div className="text-xs font-semibold">浅色模式（Light）</div>
                      <div className={`text-[11px] ${ui.muted}`}>通透浅白毛玻璃，明亮桌面更清爽</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Layout selector */}
              <section className={`rounded-xl border p-4 ${ui.card}`}>
                <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>悬浮窗布局</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => patchConfig({ layout: 'horizontal' })}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      config.layout === 'horizontal' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <Columns2 className={`h-5 w-5 ${isLight ? 'text-sky-600' : 'text-sky-400'}`} />
                    <div>
                      <div className="text-xs font-semibold">横向紧凑长条</div>
                      <div className={`text-[11px] ${ui.muted}`}>单行极简，适合置顶于屏幕上下角</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ layout: 'vertical' })}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      config.layout === 'vertical' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <Rows2 className={`h-5 w-5 ${isLight ? 'text-violet-600' : 'text-violet-400'}`} />
                    <div>
                      <div className="text-xs font-semibold">纵向信息卡片</div>
                      <div className={`text-[11px] ${ui.muted}`}>带进度条与详细容量，适合贴侧边</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Sliders & toggles */}
              <section className={`rounded-xl border p-4 flex flex-col gap-4 ${ui.card}`}>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className={`font-medium ${ui.heading}`}>背景不透明度</span>
                    <span className={`tabular-nums font-semibold ${ui.accentText}`}>
                      {Math.round(config.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={config.opacity}
                    onChange={(e) => patchConfig({ opacity: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                  <div className={`mt-0.5 flex justify-between text-[10px] ${ui.muted}`}>
                    <span>20%（高透）</span>
                    <span>60%</span>
                    <span>100%（不透明）</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className={`text-xs font-medium ${ui.heading}`}>刷新间隔</div>
                    <div className={`text-[11px] ${ui.muted}`}>间隔越长，采集器 CPU 占用越低</div>
                  </div>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 5].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => patchConfig({ refreshInterval: sec })}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          config.refreshInterval === sec
                            ? 'bg-sky-500 text-white'
                            : ui.chipIdle
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`grid grid-cols-2 gap-2.5 border-t pt-3 ${ui.divider}`}>
                  {(
                    [
                      ['alwaysOnTop', '窗口置顶', '保持浮在其他窗口上方'],
                      ['locked', '锁定位置', '防止鼠标误触拖动悬浮窗'],
                      ['compact', '紧凑尺寸', '缩小内边距与字号'],
                      ['showSparklines', '迷你波形图', '在 CPU / 内存 / GPU 旁显示趋势线'],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <label
                      key={key}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border p-2.5 ${ui.subCard}`}
                    >
                      <div>
                        <div className={`text-xs font-medium ${ui.heading}`}>{title}</div>
                        <div className={`text-[11px] ${ui.muted}`}>{desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={config[key]}
                        onChange={(e) => patchConfig({ [key]: e.target.checked })}
                        className="h-4 w-4 accent-sky-500"
                      />
                    </label>
                  ))}
                </div>

                <div className={`flex justify-end border-t pt-3 ${ui.divider}`}>
                  <button
                    type="button"
                    onClick={() => void window.monitorAPI?.resetWidgetPosition()}
                    className={`rounded-lg px-3 py-1.5 text-xs ${ui.btnSecondary}`}
                  >
                    重置悬浮窗到右上角
                  </button>
                </div>
              </section>
            </div>
          )}

          {tab === 'source' && (
            <div className="flex flex-col gap-4">
              <section className={`rounded-xl border p-4 ${ui.card}`}>
                <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>采集模式</h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({ source: { ...config.source, mode: 'local' } })
                    }
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      config.source.mode === 'local' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <div className="text-xs font-semibold">本机无端口模式（推荐）</div>
                    <p className={`mt-1 text-[11px] ${ui.muted}`}>
                      自动启动项目内 .venv 的 Glances，通过 stdout 管道传数据，不开端口、退出即关闭。
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({ source: { ...config.source, mode: 'api' } })
                    }
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      config.source.mode === 'api' ? ui.subCardActive : ui.subCardIdle
                    }`}
                  >
                    <div className="text-xs font-semibold">REST API 模式（本机 / 远程）</div>
                    <p className={`mt-1 text-[11px] ${ui.muted}`}>
                      连接已运行的 Glances 服务（如家里 Linux 的 61208 端口），自动兼容 v4 / v5。
                    </p>
                  </button>
                </div>
              </section>

              {config.source.mode === 'local' ? (
                <section className={`rounded-xl border p-4 flex flex-col gap-3 ${ui.card}`}>
                  <div>
                    <label className={`mb-1 block text-xs font-medium ${ui.heading}`}>
                      自定义 Python / Glances 路径（留空则自动探测项目 .venv 与 PATH）
                    </label>
                    <input
                      type="text"
                      value={glancesPathDraft}
                      onChange={(e) => setGlancesPathDraft(e.target.value)}
                      placeholder="例如 .venv/Scripts/python.exe 或 /usr/bin/glances"
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${ui.input}`}
                    />
                  </div>
                  <div className={`flex items-center justify-between text-[11px] ${ui.muted}`}>
                    <span className="truncate">当前使用：{status?.target || '自动检测'}</span>
                    <button
                      type="button"
                      onClick={applySourceSettings}
                      className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-600"
                    >
                      保存并应用
                    </button>
                  </div>
                </section>
              ) : (
                <section className={`rounded-xl border p-4 flex flex-col gap-3 ${ui.card}`}>
                  <div>
                    <label className={`mb-1 block text-xs font-medium ${ui.heading}`}>
                      Glances 服务地址
                    </label>
                    <input
                      type="text"
                      value={apiUrlDraft}
                      onChange={(e) => setApiUrlDraft(e.target.value)}
                      placeholder="http://127.0.0.1:61208"
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${ui.input}`}
                    />
                  </div>
                  <div>
                    <label className={`mb-1 block text-xs font-medium ${ui.heading}`}>
                      访问密码（可选，若服务端启用了 --password）
                    </label>
                    <input
                      type="password"
                      value={apiPasswordDraft}
                      onChange={(e) => setApiPasswordDraft(e.target.value)}
                      placeholder="无密码可留空"
                      className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${ui.input}`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] ${ui.muted}`}>
                      服务端启动示例：glances -w --disable-webui
                    </span>
                    <button
                      type="button"
                      onClick={applySourceSettings}
                      className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-600"
                    >
                      保存并连接
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'system' && (
            <div className="flex flex-col gap-4">
              <section className={`rounded-xl border p-4 flex flex-col gap-2.5 text-xs ${ui.card}`}>
                <div className="flex items-center justify-between">
                  <span className={ui.muted}>当前运行平台</span>
                  <span className={`font-mono ${ui.heading}`}>
                    {status?.platform ?? 'unknown'} ({status?.displayServer ?? 'unknown'})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className={`shrink-0 ${ui.muted}`}>配置文件路径</span>
                  <span className={`truncate font-mono text-[11px] ${ui.heading}`}>
                    {configPath || '加载中…'}
                  </span>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => void window.monitorAPI?.openConfigFolder()}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs ${ui.btnSecondary}`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    打开配置目录
                  </button>
                </div>
              </section>

              <section className={`rounded-xl border p-4 text-xs leading-relaxed ${ui.card}`}>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className={`font-semibold ${ui.title}`}>
                    Linux KDE Plasma (Wayland) 零侵入置顶指南
                  </h3>
                  <button
                    type="button"
                    onClick={() => void copyWmClass()}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] ${ui.btnSecondary}`}
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? '已复制类名' : '复制类名: floating-monitor'}
                  </button>
                </div>
                <p className={`text-[11px] ${ui.muted}`}>
                  Wayland 协议默认禁止应用自己强行置顶或固定屏幕绝对坐标。在 KDE Plasma 上无需安装任何插件，用系统原生窗口规则即可完美生效：
                </p>
                <ol className={`mt-2 list-decimal space-y-1 pl-4 text-[11px] ${ui.heading}`}>
                  <li>打开 KDE「系统设置」→「窗口管理」→「窗口规则」→「添加新规则」。</li>
                  <li>
                    「窗口类（应用程序）」设为完全匹配{' '}
                    <code className={`rounded px-1 ${ui.code}`}>floating-monitor</code>。
                  </li>
                  <li>
                    点击「添加属性」，勾选「保持在其他窗口之上（强制：是）」、「跳过任务栏（强制：是）」及「在所有虚拟桌面显示（强制：是）」。
                  </li>
                </ol>
                <p className={`mt-2.5 text-[11px] ${ui.muted}`}>
                  <strong className={ui.heading}>GNOME (Wayland)</strong>：可右键悬浮窗标题/使用快捷键（如 Alt+Space）勾选「总在最前」；若在 Linux X11 或 Windows 下，程序会自动置顶并记忆位置，无需额外操作。
                </p>
              </section>
            </div>
          )}
        </main>
      </div>
      </div>
    </div>
  );
};
