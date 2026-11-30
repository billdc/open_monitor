import React, { useEffect, useMemo, useState } from 'react';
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
  Languages,
  ListOrdered,
  MemoryStick,
  Minus,
  Moon,
  Network,
  RefreshCw,
  RotateCcw,
  Rows2,
  Server,
  Sliders,
  Sun,
  Thermometer,
  X,
} from 'lucide-react';
import { formatTemp } from '../shared/format';
import { getTranslations } from '../shared/i18n';
import {
  DEFAULT_CONFIG,
  type CollectorStatus,
  type EnabledModules,
  type MetricsSnapshot,
  type MonitorConfig,
} from '../shared/types';

type TabKey = 'modules' | 'appearance' | 'source' | 'system';

const MODULE_ICONS: Record<
  keyof EnabledModules,
  { dark: React.ReactNode; light: React.ReactNode }
> = {
  cpu: {
    dark: <Cpu className="h-4 w-4 text-sky-400" />,
    light: <Cpu className="h-4 w-4 text-sky-600" />,
  },
  mem: {
    dark: <MemoryStick className="h-4 w-4 text-violet-400" />,
    light: <MemoryStick className="h-4 w-4 text-violet-600" />,
  },
  network: {
    dark: <Network className="h-4 w-4 text-emerald-400" />,
    light: <Network className="h-4 w-4 text-emerald-600" />,
  },
  disk: {
    dark: <HardDrive className="h-4 w-4 text-amber-400" />,
    light: <HardDrive className="h-4 w-4 text-amber-600" />,
  },
  gpu: {
    dark: <Activity className="h-4 w-4 text-teal-400" />,
    light: <Activity className="h-4 w-4 text-teal-600" />,
  },
  temp: {
    dark: <Thermometer className="h-4 w-4 text-orange-400" />,
    light: <Thermometer className="h-4 w-4 text-orange-600" />,
  },
  appMem: {
    dark: <AppWindow className="h-4 w-4 text-indigo-400" />,
    light: <AppWindow className="h-4 w-4 text-indigo-600" />,
  },
  topProcesses: {
    dark: <ListOrdered className="h-4 w-4 text-sky-400" />,
    light: <ListOrdered className="h-4 w-4 text-sky-600" />,
  },
};

const MODULE_KEYS: (keyof EnabledModules)[] = [
  'cpu',
  'mem',
  'network',
  'disk',
  'gpu',
  'temp',
  'appMem',
  'topProcesses',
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

  const tr = useMemo(() => getTranslations(config.language), [config.language]);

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
        catTag: 'bg-slate-200/80 text-slate-600',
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
        catTag: 'bg-white/10 text-slate-300',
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
              {tr.settings.title}
            </h1>
            <p className={`text-[11px] ${ui.muted}`}>{tr.settings.subtitle}</p>
          </div>
          <div className="no-drag flex items-center gap-2">
            <button
              type="button"
              onClick={() => patchConfig({ language: config.language === 'zh' ? 'en' : 'zh' })}
              title="Switch Language / 切换语言"
              className={`cursor-pointer flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${ui.btnSecondary}`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{config.language === 'zh' ? 'EN' : '中文'}</span>
            </button>
            <div
              className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] ${statusColor}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span className="max-w-[180px] truncate">
                {status?.message ?? tr.settings.connecting}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void window.monitorAPI?.minimizeSettings()}
              title={tr.common.minimize}
              className={`cursor-pointer rounded-lg p-1.5 transition-colors ${ui.navIdle}`}
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void window.monitorAPI?.closeSettings()}
              title={tr.common.close}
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
                ['modules', tr.settings.tabs.modules, <Cpu className="h-4 w-4" key="m" />],
                ['appearance', tr.settings.tabs.appearance, <Sliders className="h-4 w-4" key="a" />],
                ['source', tr.settings.tabs.source, <Server className="h-4 w-4" key="s" />],
                ['system', tr.settings.tabs.system, <Info className="h-4 w-4" key="i" />],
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
                {tr.settings.restartCollector}
              </button>
            </div>
          </aside>

          {/* Main Content */}
          <main className="min-h-0 flex-1 overflow-y-auto p-5">
            {tab === 'modules' && (
              <div className="flex flex-col gap-4">
                <section>
                  <h2 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${ui.muted}`}>
                    {tr.settings.modulesHeading}
                  </h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MODULE_KEYS.map((key) => {
                      const enabled = config.modules[key];
                      const meta = tr.settings.moduleMeta[key];
                      const icons = MODULE_ICONS[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleModule(key)}
                          className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                            enabled
                              ? ui.subCardActive
                              : `${ui.card} opacity-65 hover:opacity-90`
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isLight ? icons.light : icons.dark}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-xs font-semibold ${ui.title}`}>
                                {meta.label}
                              </span>
                              <span
                                className={`inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                  enabled ? 'bg-sky-500 justify-end' : `${ui.toggleOff} justify-start`
                                }`}
                              >
                                <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                              </span>
                            </div>
                            <p className={`mt-1 text-[11px] leading-snug ${ui.muted}`}>
                              {meta.desc}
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
                      {tr.settings.networkInterfaceLabel}
                    </label>
                    <select
                      value={config.networkInterface}
                      onChange={(e) => patchConfig({ networkInterface: e.target.value })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${ui.input}`}
                    >
                      <option value="auto">{tr.settings.networkAutoOption}</option>
                      {(metrics?.network?.allInterfaces ?? []).map((iface) => (
                        <option key={iface} value={iface}>
                          {iface}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${ui.card}`}>
                    <label className={`block text-xs font-medium mb-1.5 ${ui.heading}`}>
                      {tr.settings.diskDeviceLabel}
                    </label>
                    <select
                      value={config.diskDevice}
                      onChange={(e) => patchConfig({ diskDevice: e.target.value })}
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${ui.input}`}
                    >
                      <option value="all">{tr.settings.diskAllOption}</option>
                      {(metrics?.disk?.allDisks ?? []).map((disk) => (
                        <option key={disk} value={disk}>
                          {disk}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>

                {/* Cumulative traffic totals */}
                <section className={`rounded-xl border p-3.5 flex flex-col gap-3 ${ui.card}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className={`text-xs font-medium ${ui.heading}`}>
                        {tr.settings.trafficTotalsTitle}
                      </h3>
                      <p className={`text-[11px] ${ui.muted}`}>
                        {tr.settings.trafficTotalsDesc}
                      </p>
                    </div>
                    <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs">
                      <span className={ui.heading}>{tr.settings.trafficTotalsToggle}</span>
                      <input
                        type="checkbox"
                        checked={config.showTrafficTotals}
                        onChange={(e) => patchConfig({ showTrafficTotals: e.target.checked })}
                        className="h-4 w-4 accent-sky-500"
                      />
                    </label>
                  </div>

                  {config.showTrafficTotals && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs ${ui.muted}`}>{tr.settings.trafficModeLabel}</span>
                        <div className="flex gap-1.5">
                          {(
                            [
                              ['session', tr.settings.trafficModeSession],
                              ['boot', tr.settings.trafficModeBoot],
                            ] as const
                          ).map(([mode, label]) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => patchConfig({ trafficTotalMode: mode })}
                              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                                config.trafficTotalMode === mode
                                  ? 'bg-sky-500 text-white'
                                  : ui.chipIdle
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {config.trafficTotalMode === 'session' && (
                        <button
                          type="button"
                          onClick={() => void window.monitorAPI?.resetTrafficTotals()}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${ui.btnSecondary}`}
                        >
                          <RotateCcw className="h-3 w-3" />
                          {tr.settings.resetTotalsBtn}
                        </button>
                      )}
                    </div>
                  )}
                </section>

                {/* Temperature sensor selection + detailed view */}
                <section className={`rounded-xl border p-3.5 flex flex-col gap-3 ${ui.card}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className={`text-xs font-medium ${ui.heading}`}>
                        {tr.settings.tempSectionTitle}
                      </h3>
                      <p className={`text-[11px] ${ui.muted}`}>
                        {tr.settings.tempSectionDesc}
                      </p>
                    </div>
                    {config.selectedSensors.length > 0 && (
                      <button
                        type="button"
                        onClick={() => patchConfig({ selectedSensors: [] })}
                        className={`text-[11px] hover:underline ${ui.accentText}`}
                      >
                        {tr.settings.restoreAuto}
                      </button>
                    )}
                  </div>

                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-2.5 ${ui.subCard}`}
                  >
                    <div>
                      <div className={`text-xs font-medium ${ui.heading}`}>
                        {tr.settings.detailedTempLabel}
                      </div>
                      <div className={`text-[11px] ${ui.muted}`}>
                        {tr.settings.detailedTempDesc}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.detailedTemp}
                      onChange={(e) => patchConfig({ detailedTemp: e.target.checked })}
                      className="h-4 w-4 accent-sky-500"
                    />
                  </label>

                  {(metrics?.sensors ?? []).length === 0 ? (
                    <p className={`rounded-lg border px-3 py-2 text-[11px] ${ui.subCard} ${ui.muted}`}>
                      {tr.settings.noSensorsFound}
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
                            <span className={`rounded px-1 py-0.2 text-[10px] ${ui.catTag}`}>
                              {tr.tempCategories[s.category]}
                            </span>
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

                {/* Top processes */}
                <section className={`rounded-xl border p-3.5 flex flex-col gap-3 ${ui.card}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className={`text-xs font-medium ${ui.heading}`}>
                        {tr.settings.topProcessSectionTitle}
                      </h3>
                      <p className={`text-[11px] ${ui.muted}`}>
                        {tr.settings.topProcessSectionDesc}
                      </p>
                    </div>
                    {config.layout === 'horizontal' && (
                      <button
                        type="button"
                        onClick={() => patchConfig({ layout: 'vertical' })}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium ${ui.btnSecondary}`}
                      >
                        {tr.settings.switchToVerticalBtn}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${ui.muted}`}>
                        {tr.settings.topProcessCountLabel}
                      </span>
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
                      <span className={`text-xs ${ui.muted}`}>
                        {tr.settings.topProcessViewLabel}
                      </span>
                      <div className="flex gap-1.5">
                        {(
                          [
                            ['both', tr.settings.viewBothLabel],
                            ['cpu', tr.settings.viewCpuOnlyLabel],
                            ['mem', tr.settings.viewMemOnlyLabel],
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
                {/* Language selector */}
                <section className={`rounded-xl border p-4 ${ui.card}`}>
                  <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>
                    {tr.settings.languageHeading}
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => patchConfig({ language: 'zh' })}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        config.language === 'zh' ? ui.subCardActive : ui.subCardIdle
                      }`}
                    >
                      <Languages className={`h-5 w-5 ${isLight ? 'text-sky-600' : 'text-sky-400'}`} />
                      <div>
                        <div className="text-xs font-semibold">简体中文</div>
                        <div className={`text-[11px] ${ui.muted}`}>{tr.settings.languageZhDesc}</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => patchConfig({ language: 'en' })}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        config.language === 'en' ? ui.subCardActive : ui.subCardIdle
                      }`}
                    >
                      <Languages className={`h-5 w-5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
                      <div>
                        <div className="text-xs font-semibold">English</div>
                        <div className={`text-[11px] ${ui.muted}`}>{tr.settings.languageEnDesc}</div>
                      </div>
                    </button>
                  </div>
                </section>

                {/* Theme selector */}
                <section className={`rounded-xl border p-4 ${ui.card}`}>
                  <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>
                    {tr.settings.themeHeading}
                  </h2>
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
                        <div className="text-xs font-semibold">{tr.settings.themeDarkTitle}</div>
                        <div className={`text-[11px] ${ui.muted}`}>{tr.settings.themeDarkDesc}</div>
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
                        <div className="text-xs font-semibold">{tr.settings.themeLightTitle}</div>
                        <div className={`text-[11px] ${ui.muted}`}>{tr.settings.themeLightDesc}</div>
                      </div>
                    </button>
                  </div>
                </section>

                {/* Layout selector */}
                <section className={`rounded-xl border p-4 ${ui.card}`}>
                  <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>
                    {tr.settings.layoutHeading}
                  </h2>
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
                        <div className="text-xs font-semibold">
                          {tr.settings.layoutHorizontalTitle}
                        </div>
                        <div className={`text-[11px] ${ui.muted}`}>
                          {tr.settings.layoutHorizontalDesc}
                        </div>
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
                        <div className="text-xs font-semibold">
                          {tr.settings.layoutVerticalTitle}
                        </div>
                        <div className={`text-[11px] ${ui.muted}`}>
                          {tr.settings.layoutVerticalDesc}
                        </div>
                      </div>
                    </button>
                  </div>
                </section>

                {/* Sliders & toggles */}
                <section className={`rounded-xl border p-4 flex flex-col gap-4 ${ui.card}`}>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className={`font-medium ${ui.heading}`}>
                        {tr.settings.opacityLabel}
                      </span>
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
                      <span>{tr.settings.opacityLow}</span>
                      <span>60%</span>
                      <span>{tr.settings.opacityHigh}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <div className={`text-xs font-medium ${ui.heading}`}>
                        {tr.settings.refreshIntervalLabel}
                      </div>
                      <div className={`text-[11px] ${ui.muted}`}>
                        {tr.settings.refreshIntervalDesc}
                      </div>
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
                    {(['alwaysOnTop', 'locked', 'compact', 'showSparklines'] as const).map(
                      (key) => (
                        <label
                          key={key}
                          className={`flex cursor-pointer items-center justify-between rounded-lg border p-2.5 ${ui.subCard}`}
                        >
                          <div>
                            <div className={`text-xs font-medium ${ui.heading}`}>
                              {tr.settings.toggles[key].title}
                            </div>
                            <div className={`text-[11px] ${ui.muted}`}>
                              {tr.settings.toggles[key].desc}
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={config[key]}
                            onChange={(e) => patchConfig({ [key]: e.target.checked })}
                            className="h-4 w-4 accent-sky-500"
                          />
                        </label>
                      ),
                    )}
                  </div>

                  <div className={`flex justify-end border-t pt-3 ${ui.divider}`}>
                    <button
                      type="button"
                      onClick={() => void window.monitorAPI?.resetWidgetPosition()}
                      className={`rounded-lg px-3 py-1.5 text-xs ${ui.btnSecondary}`}
                    >
                      {tr.settings.resetPositionBtn}
                    </button>
                  </div>
                </section>
              </div>
            )}

            {tab === 'source' && (
              <div className="flex flex-col gap-4">
                <section className={`rounded-xl border p-4 ${ui.card}`}>
                  <h2 className={`mb-3 text-xs font-semibold ${ui.heading}`}>
                    {tr.settings.sourceModeHeading}
                  </h2>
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
                      <div className="text-xs font-semibold">{tr.settings.sourceLocalTitle}</div>
                      <p className={`mt-1 text-[11px] ${ui.muted}`}>
                        {tr.settings.sourceLocalDesc}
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
                      <div className="text-xs font-semibold">{tr.settings.sourceApiTitle}</div>
                      <p className={`mt-1 text-[11px] ${ui.muted}`}>{tr.settings.sourceApiDesc}</p>
                    </button>
                  </div>
                </section>

                {config.source.mode === 'local' ? (
                  <section className={`rounded-xl border p-4 flex flex-col gap-3 ${ui.card}`}>
                    <div>
                      <label className={`mb-1 block text-xs font-medium ${ui.heading}`}>
                        {tr.settings.customPathLabel}
                      </label>
                      <input
                        type="text"
                        value={glancesPathDraft}
                        onChange={(e) => setGlancesPathDraft(e.target.value)}
                        placeholder={tr.settings.customPathPlaceholder}
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${ui.input}`}
                      />
                    </div>
                    <div className={`flex items-center justify-between text-[11px] ${ui.muted}`}>
                      <span className="truncate">
                        {tr.settings.currentTarget(status?.target || tr.settings.autoDetect)}
                      </span>
                      <button
                        type="button"
                        onClick={applySourceSettings}
                        className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-600"
                      >
                        {tr.settings.saveAndApply}
                      </button>
                    </div>
                  </section>
                ) : (
                  <section className={`rounded-xl border p-4 flex flex-col gap-3 ${ui.card}`}>
                    <div>
                      <label className={`mb-1 block text-xs font-medium ${ui.heading}`}>
                        {tr.settings.apiUrlLabel}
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
                        {tr.settings.apiPasswordLabel}
                      </label>
                      <input
                        type="password"
                        value={apiPasswordDraft}
                        onChange={(e) => setApiPasswordDraft(e.target.value)}
                        placeholder={tr.settings.apiPasswordPlaceholder}
                        className={`w-full rounded-lg border px-3 py-2 text-xs outline-none ${ui.input}`}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] ${ui.muted}`}>{tr.settings.apiHint}</span>
                      <button
                        type="button"
                        onClick={applySourceSettings}
                        className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-600"
                      >
                        {tr.settings.saveAndConnect}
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
                    <span className={ui.muted}>{tr.settings.platformLabel}</span>
                    <span className={`font-mono ${ui.heading}`}>
                      {status?.platform ?? 'unknown'} ({status?.displayServer ?? 'unknown'})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className={`shrink-0 ${ui.muted}`}>{tr.settings.configPathLabel}</span>
                    <span className={`truncate font-mono text-[11px] ${ui.heading}`}>
                      {configPath || tr.settings.loading}
                    </span>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => void window.monitorAPI?.openConfigFolder()}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs ${ui.btnSecondary}`}
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      {tr.settings.openConfigFolder}
                    </button>
                  </div>
                </section>

                <section className={`rounded-xl border p-4 text-xs leading-relaxed ${ui.card}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className={`font-semibold ${ui.title}`}>{tr.settings.waylandGuideTitle}</h3>
                    <button
                      type="button"
                      onClick={() => void copyWmClass()}
                      className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] ${ui.btnSecondary}`}
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? tr.settings.copiedWmClass : tr.settings.copyWmClass}
                    </button>
                  </div>
                  <p className={`text-[11px] ${ui.muted}`}>{tr.settings.waylandGuideIntro}</p>
                  <ol className={`mt-2 list-decimal space-y-1 pl-4 text-[11px] ${ui.heading}`}>
                    <li>{tr.settings.waylandStep1}</li>
                    <li>
                      {tr.settings.waylandStep2Prefix}
                      <code className={`rounded px-1 ${ui.code}`}>floating-monitor</code>
                      {tr.settings.waylandStep2Suffix}
                    </li>
                    <li>{tr.settings.waylandStep3}</li>
                  </ol>
                  <p className={`mt-2.5 text-[11px] ${ui.muted}`}>
                    <strong className={ui.heading}>{tr.settings.waylandGnomePrefix}</strong>
                    {tr.settings.waylandGnomeText}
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
