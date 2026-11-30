import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  ArrowDown,
  ArrowUp,
  Columns2,
  Cpu,
  HardDrive,
  ListOrdered,
  Lock,
  MemoryStick,
  Moon,
  RotateCcw,
  Rows2,
  Settings,
  Sun,
  Thermometer,
  Unlock,
} from 'lucide-react';
import {
  formatBytes,
  formatPercent,
  formatProcessCpu,
  formatSpeed,
  formatTemp,
  formatTrafficBytes,
  getThresholdLevel,
  thresholdBarClass,
  thresholdTextClass,
} from '../shared/format';
import { getTranslations } from '../shared/i18n';
import {
  DEFAULT_CONFIG,
  type CollectorStatus,
  type MetricsSnapshot,
  type MonitorConfig,
  type ProcessItem,
  type TempCategory,
  type TempSensor,
  type TopProcessView,
} from '../shared/types';
import { Sparkline } from './Sparkline';

const MAX_HISTORY = 24;

const CATEGORY_ORDER: Record<TempCategory, number> = {
  cpu: 0,
  gpu: 1,
  disk: 2,
  other: 3,
};

function pickSensors(
  allSensors: TempSensor[],
  selectedIds: string[],
  maxAuto: number,
  detailed: boolean,
): TempSensor[] {
  if (allSensors.length === 0) return [];
  const sortFn = (a: TempSensor, b: TempSensor): number => {
    const catDiff = (CATEGORY_ORDER[a.category] ?? 3) - (CATEGORY_ORDER[b.category] ?? 3);
    if (catDiff !== 0) return catDiff;
    const al = a.label.toLowerCase();
    const bl = b.label.toLowerCase();
    const aPrimary = al.includes('package') || al.includes('tctl') || al.includes('tdie') ? 0 : 1;
    const bPrimary = bl.includes('package') || bl.includes('tctl') || bl.includes('tdie') ? 0 : 1;
    if (aPrimary !== bPrimary) return aPrimary - bPrimary;
    return a.label.localeCompare(b.label);
  };

  if (selectedIds.length > 0) {
    const picked = allSensors.filter((s) => selectedIds.includes(s.id)).sort(sortFn);
    if (picked.length > 0) return picked;
  }

  const sorted = [...allSensors].sort(sortFn);
  if (detailed) return sorted;

  // Auto-pick: try to include best sensor from each distinct category first
  const seen = new Set<TempCategory>();
  const diverse: TempSensor[] = [];
  for (const s of sorted) {
    if (!seen.has(s.category)) {
      seen.add(s.category);
      diverse.push(s);
      if (diverse.length >= maxAuto) return diverse;
    }
  }
  for (const s of sorted) {
    if (!diverse.includes(s)) {
      diverse.push(s);
      if (diverse.length >= maxAuto) break;
    }
  }
  return diverse;
}

function shortSensorLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('package') || lower.includes('tctl') || lower.includes('tdie')) return 'CPU';
  if (lower === 'gpu' || lower.startsWith('gpu ')) return label;
  if (label.length > 10) return `${label.slice(0, 9)}…`;
  return label;
}

export const WidgetApp: React.FC = () => {
  const [config, setConfig] = useState<MonitorConfig>(DEFAULT_CONFIG);
  const [metrics, setMetrics] = useState<MetricsSnapshot | null>(null);
  const [status, setStatus] = useState<CollectorStatus | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memHistory, setMemHistory] = useState<number[]>([]);
  const [gpuHistory, setGpuHistory] = useState<number[]>([]);
  const [hovered, setHovered] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tr = useMemo(() => getTranslations(config.language), [config.language]);

  const handleMouseEnter = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    hideTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      hideTimerRef.current = null;
    }, 180);
  };

  useEffect(() => {
    document.title = '';
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const api = window.monitorAPI;
    if (!api) return;

    void api.getConfig().then((cfg) => {
      if (active && cfg) setConfig(cfg);
    });
    void api.getStatus().then((st) => {
      if (active && st) setStatus(st);
    });
    void api.getLatestMetrics().then((snap) => {
      if (active && snap) setMetrics(snap);
    });

    const offConfig = api.onConfig((cfg) => setConfig(cfg));
    const offStatus = api.onStatus((st) => setStatus(st));
    const offMetrics = api.onMetrics((snap) => {
      setMetrics(snap);
      if (snap.cpu) {
        setCpuHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap.cpu!.total]);
      }
      if (snap.mem) {
        setMemHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap.mem!.percent]);
      }
      if (snap.gpus.length > 0) {
        setGpuHistory((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap.gpus[0].util]);
      }
    });

    return () => {
      active = false;
      offConfig();
      offStatus();
      offMetrics();
    };
  }, []);

  // Keep transparent window tightly fitted to actual widget dimensions
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !window.monitorAPI) return;

    const notifySize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        window.monitorAPI.resizeWidget(Math.ceil(rect.width), Math.ceil(rect.height));
      }
    };

    const observer = new ResizeObserver(() => {
      requestAnimationFrame(notifySize);
    });
    observer.observe(el);
    notifySize();

    return () => observer.disconnect();
  }, [
    config.layout,
    config.compact,
    config.showSparklines,
    config.showTrafficTotals,
    config.trafficTotalMode,
    config.detailedTemp,
    config.language,
    config.modules,
    config.topProcessCount,
    config.topProcessView,
    metrics,
    status,
  ]);

  const isHorizontal = config.layout === 'horizontal';
  const showDetailedTemp = !isHorizontal && config.detailedTemp;

  const sensors = useMemo(
    () =>
      pickSensors(
        metrics?.sensors ?? [],
        config.selectedSensors,
        isHorizontal ? 2 : 3,
        showDetailedTemp,
      ),
    [metrics?.sensors, config.selectedSensors, isHorizontal, showDetailedTemp],
  );

  const primaryGpu = metrics?.gpus[0] ?? null;
  const isLight = config.theme === 'light';

  const bgStyle: React.CSSProperties = {
    backgroundColor: isLight
      ? `rgba(255, 255, 255, ${config.opacity})`
      : `rgba(15, 23, 42, ${config.opacity})`,
  };

  // Theme-aware color tokens
  const t = isLight
    ? {
        shell: 'border-slate-900/15 text-slate-900 shadow-sm',
        dividerX: 'divide-slate-900/10',
        dividerTop: 'border-slate-900/10',
        muted: 'text-slate-500',
        label: 'text-slate-700',
        value: 'text-slate-800',
        track: 'bg-slate-900/10',
        cpuIcon: 'text-sky-600',
        memIcon: 'text-violet-600',
        gpuIcon: 'text-teal-600',
        diskIcon: 'text-amber-600',
        tempIcon: 'text-orange-600',
        appIcon: 'text-indigo-600',
        procIcon: 'text-sky-600',
        cpuTag: 'text-sky-700',
        memTag: 'text-violet-700',
        catBadge: 'bg-slate-900/8 text-slate-600',
        pillActive: 'bg-sky-500/15 text-sky-700 font-semibold',
        pillIdle: 'text-slate-500 hover:bg-slate-900/8 hover:text-slate-800',
        countBadge: 'text-slate-400',
        rxIcon: 'text-emerald-600',
        rxText: 'text-emerald-700',
        txIcon: 'text-cyan-600',
        txText: 'text-cyan-700',
        cpuStroke: '#0284c7',
        cpuFill: 'rgba(2, 132, 199, 0.16)',
        memStroke: '#7c3aed',
        memFill: 'rgba(124, 58, 237, 0.16)',
        gpuStroke: '#0d9488',
        gpuFill: 'rgba(13, 148, 136, 0.16)',
        cpuBar: 'bg-sky-500',
        memBar: 'bg-violet-500',
        gpuBar: 'bg-teal-500',
        toolbar: 'bg-white/95 border-slate-900/15 shadow-sm',
        toolbarBtn: 'text-slate-600 hover:bg-slate-900/10 hover:text-slate-900',
        toolbarLock: 'text-amber-600',
        waitBtn: 'bg-slate-900/10 text-sky-700 hover:bg-slate-900/15',
      }
    : {
        shell: 'border-white/12 text-slate-100',
        dividerX: 'divide-white/10',
        dividerTop: 'border-white/8',
        muted: 'text-slate-400',
        label: 'text-slate-300',
        value: 'text-slate-200',
        track: 'bg-white/10',
        cpuIcon: 'text-sky-400',
        memIcon: 'text-violet-400',
        gpuIcon: 'text-teal-400',
        diskIcon: 'text-amber-400',
        tempIcon: 'text-orange-400',
        appIcon: 'text-indigo-400',
        procIcon: 'text-sky-400',
        cpuTag: 'text-sky-300',
        memTag: 'text-violet-300',
        catBadge: 'bg-white/10 text-slate-300',
        pillActive: 'bg-sky-500/25 text-sky-200 font-semibold',
        pillIdle: 'text-slate-400 hover:bg-white/10 hover:text-slate-200',
        countBadge: 'text-slate-500',
        rxIcon: 'text-emerald-400',
        rxText: 'text-emerald-300',
        txIcon: 'text-cyan-400',
        txText: 'text-cyan-300',
        cpuStroke: '#38bdf8',
        cpuFill: 'rgba(56, 189, 248, 0.14)',
        memStroke: '#a78bfa',
        memFill: 'rgba(167, 139, 250, 0.14)',
        gpuStroke: '#2dd4bf',
        gpuFill: 'rgba(45, 212, 191, 0.14)',
        cpuBar: 'bg-sky-400',
        memBar: 'bg-violet-400',
        gpuBar: 'bg-teal-400',
        toolbar: 'bg-slate-900/92 border-white/12',
        toolbarBtn: 'text-slate-300 hover:bg-white/10 hover:text-white',
        toolbarLock: 'text-amber-300',
        waitBtn: 'bg-white/10 text-sky-300 hover:bg-white/20',
      };

  const useCssDrag = status?.displayServer === 'wayland';
  const dragClass = !config.locked && useCssDrag ? 'drag-region' : 'no-drag';

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (config.locked || useCssDrag || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, [data-no-drag="true"]')) return;

    const startX = e.screenX;
    const startY = e.screenY;
    let moved = false;
    window.monitorAPI?.startWidgetDrag();

    const onMove = (ev: MouseEvent) => {
      if ((ev.buttons & 1) === 0) {
        cleanup();
        return;
      }
      const dx = ev.screenX - startX;
      const dy = ev.screenY - startY;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;
      window.monitorAPI?.moveWidgetDrag(dx, dy);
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

  const toggleLayout = () => {
    void window.monitorAPI?.updateConfig({
      layout: isHorizontal ? 'vertical' : 'horizontal',
    });
  };

  const toggleTheme = () => {
    void window.monitorAPI?.updateConfig({
      theme: isLight ? 'dark' : 'light',
    });
  };

  const toggleLock = () => {
    void window.monitorAPI?.updateConfig({ locked: !config.locked });
  };

  const openSettings = () => {
    void window.monitorAPI?.openSettings();
  };

  const resetTotals = () => {
    void window.monitorAPI?.resetTrafficTotals();
  };

  const setTopProcessView = (view: TopProcessView) => {
    void window.monitorAPI?.updateConfig({ topProcessView: view });
  };

  const toggleTopProcessCount = () => {
    void window.monitorAPI?.updateConfig({
      topProcessCount: config.topProcessCount === 10 ? 5 : 10,
    });
  };

  const totalModeLabel =
    config.trafficTotalMode === 'boot' ? tr.widget.bootTotal : tr.widget.sessionTotal;

  const renderProcessList = (items: ProcessItem[], mode: 'cpu' | 'mem') => {
    if (items.length === 0) {
      return <div className={`text-[10px] ${t.muted}`}>{tr.common.noData}</div>;
    }
    return (
      <div className="flex flex-col gap-0.5">
        {items.map((item, idx) => {
          const level =
            mode === 'cpu'
              ? getThresholdLevel(item.cpuPercent, 25, 50)
              : getThresholdLevel(item.memPercent, 15, 30);
          return (
            <div
              key={`${mode}-${item.name}-${idx}`}
              title={tr.widget.processTooltip(
                item.name,
                item.count,
                `${item.cpuPercent.toFixed(1)}%`,
                formatBytes(item.rssBytes),
                `${item.memPercent.toFixed(1)}%`,
              )}
              className="flex items-center justify-between gap-1.5 leading-tight"
            >
              <div className="flex min-w-0 items-center gap-1">
                <span className={`w-3.5 shrink-0 text-right tabular-nums text-[10px] ${t.muted}`}>
                  {idx + 1}
                </span>
                <span className={`truncate text-[11px] ${t.value}`}>{item.name}</span>
                {item.count > 1 && (
                  <span className={`shrink-0 tabular-nums text-[9px] ${t.countBadge}`}>
                    ×{item.count}
                  </span>
                )}
              </div>
              <span
                className={`shrink-0 tabular-nums text-[11px] font-medium ${thresholdTextClass(
                  level,
                  config.theme,
                )}`}
              >
                {mode === 'cpu' ? formatProcessCpu(item.cpuPercent) : formatBytes(item.rssBytes)}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const hasAnyEnabled =
    config.modules.cpu ||
    config.modules.mem ||
    config.modules.network ||
    config.modules.disk ||
    config.modules.temp ||
    config.modules.gpu ||
    config.modules.appMem ||
    (!isHorizontal && config.modules.topProcesses);

  const isWaiting = !metrics;

  const netSum = metrics?.network ? metrics.network.rxTotal + metrics.network.txTotal : 0;
  const diskSum = metrics?.disk ? metrics.disk.readTotal + metrics.disk.writeTotal : 0;

  return (
    <div ref={rootRef} className="inline-block p-1">
      <div
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onDoubleClick={openSettings}
        style={bgStyle}
        className={`relative ${dragClass} ${
          !config.locked && !useCssDrag ? 'cursor-grab active:cursor-grabbing' : ''
        } ${
          isHorizontal ? 'inline-flex items-center' : 'w-[248px] flex flex-col'
        } rounded-xl border ${t.shell} backdrop-blur-md transition-colors duration-150 ${
          config.compact ? 'p-1.5 text-[11px]' : 'p-2 text-xs'
        }`}
      >
        {/* Floating quick action buttons on hover */}
        <div
          data-no-drag="true"
          onMouseDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onMouseEnter={handleMouseEnter}
          className={`no-drag absolute z-20 flex items-center gap-1 rounded-lg border px-1.5 py-1 shadow-md backdrop-blur-md transition-all duration-150 ${
            isHorizontal ? 'right-1.5 top-1/2 -translate-y-1/2' : 'right-1.5 top-1.5'
          } ${t.toolbar} ${
            hovered ? 'opacity-100 scale-100' : 'pointer-events-none opacity-0 scale-95'
          }`}
        >
          <button
            type="button"
            onClick={toggleTheme}
            title={isLight ? tr.widget.switchToDark : tr.widget.switchToLight}
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${t.toolbarBtn}`}
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleLayout}
            title={isHorizontal ? tr.widget.switchToVertical : tr.widget.switchToHorizontal}
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${t.toolbarBtn}`}
          >
            {isHorizontal ? <Rows2 className="h-3.5 w-3.5" /> : <Columns2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleLock}
            title={config.locked ? tr.widget.unlockDrag : tr.widget.lockPosition}
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${
              config.locked ? `${t.toolbarLock} hover:bg-white/10` : t.toolbarBtn
            }`}
          >
            {config.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={openSettings}
            title={tr.widget.openSettings}
            className={`cursor-pointer rounded-md p-1.5 transition-colors ${t.toolbarBtn}`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Waiting or error state */}
        {isWaiting ? (
          <div className={`flex items-center gap-2 px-2 py-0.5 ${t.label}`}>
            <span
              className={`h-2 w-2 rounded-full ${
                status?.state === 'error' ? 'bg-rose-500' : 'animate-pulse bg-sky-500'
              }`}
            />
            <span className="max-w-[260px] truncate text-xs">
              {status?.message ?? tr.widget.connecting}
            </span>
            <button
              type="button"
              onClick={openSettings}
              className={`no-drag ml-1 rounded px-1.5 py-0.5 text-[11px] ${t.waitBtn}`}
            >
              {tr.common.settings}
            </button>
          </div>
        ) : !hasAnyEnabled ? (
          <div className={`flex items-center gap-2 px-2 py-0.5 ${t.label}`}>
            <span>{tr.widget.noModulesEnabled}</span>
            <button
              type="button"
              onClick={openSettings}
              className={`no-drag rounded px-1.5 py-0.5 ${t.waitBtn}`}
            >
              {tr.widget.goEnable}
            </button>
          </div>
        ) : isHorizontal ? (
          /* ==================== HORIZONTAL BAR LAYOUT ==================== */
          <div className={`flex items-center divide-x ${t.dividerX}`}>
            {config.modules.cpu && metrics.cpu && (
              <div className="flex items-center gap-1.5 px-2 first:pl-1 last:pr-1">
                <Cpu className={`h-3.5 w-3.5 shrink-0 ${t.cpuIcon}`} />
                <span
                  className={`tabular-nums font-semibold min-w-[32px] text-right ${thresholdTextClass(
                    getThresholdLevel(metrics.cpu.total, 70, 90),
                    config.theme,
                  )}`}
                >
                  {formatPercent(metrics.cpu.total)}
                </span>
                {config.showSparklines && !config.compact && (
                  <Sparkline
                    values={cpuHistory}
                    stroke={t.cpuStroke}
                    fill={t.cpuFill}
                    width={28}
                    height={15}
                  />
                )}
              </div>
            )}

            {config.modules.mem && metrics.mem && (
              <div className="flex items-center gap-1.5 px-2 first:pl-1 last:pr-1">
                <MemoryStick className={`h-3.5 w-3.5 shrink-0 ${t.memIcon}`} />
                <span
                  className={`tabular-nums font-semibold min-w-[32px] text-right ${thresholdTextClass(
                    getThresholdLevel(metrics.mem.percent, 75, 90),
                    config.theme,
                  )}`}
                >
                  {formatPercent(metrics.mem.percent)}
                </span>
                {!config.compact && (
                  <span className={`tabular-nums text-[10px] ${t.muted}`}>
                    {formatBytes(metrics.mem.used)}
                  </span>
                )}
              </div>
            )}

            {config.modules.network && metrics.network && (
              <div
                title={tr.widget.netTotalTooltip(
                  totalModeLabel,
                  formatTrafficBytes(metrics.network.rxTotal),
                  formatTrafficBytes(metrics.network.txTotal),
                  formatTrafficBytes(netSum),
                )}
                className="flex items-center gap-2 px-2 first:pl-1 last:pr-1"
              >
                <div className="flex items-center gap-0.5">
                  <ArrowDown className={`h-3 w-3 shrink-0 ${t.rxIcon}`} />
                  <span className={`tabular-nums min-w-[54px] text-right font-medium ${t.rxText}`}>
                    {formatSpeed(metrics.network.rxRate)}
                  </span>
                </div>
                <div className="flex items-center gap-0.5">
                  <ArrowUp className={`h-3 w-3 shrink-0 ${t.txIcon}`} />
                  <span className={`tabular-nums min-w-[54px] text-right font-medium ${t.txText}`}>
                    {formatSpeed(metrics.network.txRate)}
                  </span>
                </div>
                {config.showTrafficTotals && !config.compact && (
                  <span className={`tabular-nums text-[10px] ${t.muted}`}>
                    Σ{formatTrafficBytes(netSum)}
                  </span>
                )}
              </div>
            )}

            {config.modules.disk && metrics.disk && (
              <div
                title={tr.widget.diskTotalTooltip(
                  totalModeLabel,
                  formatTrafficBytes(metrics.disk.readTotal),
                  formatTrafficBytes(metrics.disk.writeTotal),
                  formatTrafficBytes(diskSum),
                )}
                className="flex items-center gap-1.5 px-2 first:pl-1 last:pr-1"
              >
                <HardDrive className={`h-3.5 w-3.5 shrink-0 ${t.diskIcon}`} />
                <span className={`tabular-nums min-w-[56px] text-right ${t.value}`}>
                  <span className={`text-[10px] mr-0.5 ${t.muted}`}>R</span>
                  {formatSpeed(metrics.disk.readRate)}
                </span>
                <span className={`tabular-nums min-w-[56px] text-right ${t.value}`}>
                  <span className={`text-[10px] mr-0.5 ${t.muted}`}>W</span>
                  {formatSpeed(metrics.disk.writeRate)}
                </span>
                {config.showTrafficTotals && !config.compact && (
                  <span className={`tabular-nums text-[10px] ${t.muted}`}>
                    Σ{formatTrafficBytes(diskSum)}
                  </span>
                )}
              </div>
            )}

            {config.modules.gpu && primaryGpu && (
              <div className="flex items-center gap-1.5 px-2 first:pl-1 last:pr-1">
                <Activity className={`h-3.5 w-3.5 shrink-0 ${t.gpuIcon}`} />
                <span className={`text-[10px] ${t.muted}`}>{tr.common.gpu}</span>
                <span
                  className={`tabular-nums font-semibold min-w-[30px] text-right ${thresholdTextClass(
                    getThresholdLevel(primaryGpu.util, 80, 95),
                    config.theme,
                  )}`}
                >
                  {formatPercent(primaryGpu.util)}
                </span>
              </div>
            )}

            {config.modules.temp && sensors.length > 0 && (
              <div className="flex items-center gap-2 px-2 first:pl-1 last:pr-1">
                <Thermometer className={`h-3.5 w-3.5 shrink-0 ${t.tempIcon}`} />
                {sensors.map((s) => (
                  <div
                    key={s.id}
                    title={tr.widget.tempTooltip(
                      s.label,
                      formatTemp(s.value),
                      formatTemp(s.peak),
                      tr.tempCategories[s.category],
                    )}
                    className="flex items-center gap-1"
                  >
                    {sensors.length > 1 && (
                      <span className={`text-[10px] ${t.muted}`}>{shortSensorLabel(s.label)}</span>
                    )}
                    <span
                      className={`tabular-nums font-semibold ${thresholdTextClass(
                        getThresholdLevel(s.value, s.warning ?? 70, s.critical ?? 85),
                        config.theme,
                      )}`}
                    >
                      {formatTemp(s.value)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {config.modules.appMem && metrics.appMem && (
              <div
                title={tr.widget.appTooltip(
                  formatProcessCpu(metrics.appMem.cpuPercent),
                  formatProcessCpu(metrics.appMem.electronCpuPercent),
                  formatProcessCpu(metrics.appMem.collectorCpuPercent),
                  formatBytes(metrics.appMem.totalBytes),
                  formatBytes(metrics.appMem.electronBytes),
                  formatBytes(metrics.appMem.collectorBytes),
                  metrics.appMem.collectorBytes > 0,
                )}
                className="flex items-center gap-1.5 px-2 first:pl-1 last:pr-1"
              >
                <AppWindow className={`h-3.5 w-3.5 shrink-0 ${t.appIcon}`} />
                <span className={`text-[10px] ${t.muted}`}>APP</span>
                <span className={`tabular-nums font-semibold ${t.cpuTag}`}>
                  {formatProcessCpu(metrics.appMem.cpuPercent)}
                </span>
                <span className={`tabular-nums font-semibold ${t.value}`}>
                  {formatBytes(metrics.appMem.totalBytes)}
                </span>
              </div>
            )}
          </div>
        ) : (
          /* ==================== VERTICAL CARD LAYOUT ==================== */
          <div className={`flex flex-col ${config.compact ? 'gap-1.5' : 'gap-2'}`}>
            {config.modules.cpu && metrics.cpu && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 ${t.label}`}>
                    <Cpu className={`h-3.5 w-3.5 ${t.cpuIcon}`} />
                    <span className="font-medium">{tr.common.cpu}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {config.showSparklines && (
                      <Sparkline
                        values={cpuHistory}
                        stroke={t.cpuStroke}
                        fill={t.cpuFill}
                        width={42}
                        height={14}
                      />
                    )}
                    <span
                      className={`tabular-nums font-semibold min-w-[34px] text-right ${thresholdTextClass(
                        getThresholdLevel(metrics.cpu.total, 70, 90),
                        config.theme,
                      )}`}
                    >
                      {formatPercent(metrics.cpu.total)}
                    </span>
                  </div>
                </div>
                <div className={`h-1 w-full overflow-hidden rounded-full ${t.track}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${thresholdBarClass(
                      getThresholdLevel(metrics.cpu.total, 70, 90),
                      t.cpuBar,
                    )}`}
                    style={{ width: `${Math.min(100, Math.max(0, metrics.cpu.total))}%` }}
                  />
                </div>
              </div>
            )}

            {config.modules.mem && metrics.mem && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 ${t.label}`}>
                    <MemoryStick className={`h-3.5 w-3.5 ${t.memIcon}`} />
                    <span className="font-medium">{tr.common.mem}</span>
                    <span className={`tabular-nums text-[10px] ${t.muted}`}>
                      {formatBytes(metrics.mem.used)}/{formatBytes(metrics.mem.total)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {config.showSparklines && !config.compact && (
                      <Sparkline
                        values={memHistory}
                        stroke={t.memStroke}
                        fill={t.memFill}
                        width={32}
                        height={14}
                      />
                    )}
                    <span
                      className={`tabular-nums font-semibold min-w-[34px] text-right ${thresholdTextClass(
                        getThresholdLevel(metrics.mem.percent, 75, 90),
                        config.theme,
                      )}`}
                    >
                      {formatPercent(metrics.mem.percent)}
                    </span>
                  </div>
                </div>
                <div className={`h-1 w-full overflow-hidden rounded-full ${t.track}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${thresholdBarClass(
                      getThresholdLevel(metrics.mem.percent, 75, 90),
                      t.memBar,
                    )}`}
                    style={{ width: `${Math.min(100, Math.max(0, metrics.mem.percent))}%` }}
                  />
                </div>
              </div>
            )}

            {config.modules.gpu && primaryGpu && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1.5 ${t.label}`}>
                    <Activity className={`h-3.5 w-3.5 ${t.gpuIcon}`} />
                    <span className="font-medium">{tr.common.gpu}</span>
                    <span className={`tabular-nums text-[10px] ${t.muted}`}>
                      {tr.common.vram} {formatPercent(primaryGpu.memPercent)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {config.showSparklines && !config.compact && (
                      <Sparkline
                        values={gpuHistory}
                        stroke={t.gpuStroke}
                        fill={t.gpuFill}
                        width={32}
                        height={14}
                      />
                    )}
                    <span
                      className={`tabular-nums font-semibold min-w-[34px] text-right ${thresholdTextClass(
                        getThresholdLevel(primaryGpu.util, 80, 95),
                        config.theme,
                      )}`}
                    >
                      {formatPercent(primaryGpu.util)}
                    </span>
                  </div>
                </div>
                <div className={`h-1 w-full overflow-hidden rounded-full ${t.track}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${thresholdBarClass(
                      getThresholdLevel(primaryGpu.util, 80, 95),
                      t.gpuBar,
                    )}`}
                    style={{ width: `${Math.min(100, Math.max(0, primaryGpu.util))}%` }}
                  />
                </div>
              </div>
            )}

            {config.modules.network && metrics.network && (
              <div
                title={tr.widget.netTotalTooltip(
                  totalModeLabel,
                  formatTrafficBytes(metrics.network.rxTotal),
                  formatTrafficBytes(metrics.network.txTotal),
                  formatTrafficBytes(netSum),
                )}
                className={`flex flex-col gap-0.5 border-t pt-1.5 ${t.dividerTop}`}
              >
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1 ${t.rxText}`}>
                    <ArrowDown className={`h-3.5 w-3.5 ${t.rxIcon}`} />
                    <span className="tabular-nums font-medium">
                      {formatSpeed(metrics.network.rxRate)}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1 ${t.txText}`}>
                    <ArrowUp className={`h-3.5 w-3.5 ${t.txIcon}`} />
                    <span className="tabular-nums font-medium">
                      {formatSpeed(metrics.network.txRate)}
                    </span>
                  </div>
                </div>
                {config.showTrafficTotals && (
                  <div className={`flex items-center justify-between text-[10px] tabular-nums ${t.muted}`}>
                    <span className="truncate">
                      ↓{formatTrafficBytes(metrics.network.rxTotal)} ↑
                      {formatTrafficBytes(metrics.network.txTotal)}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={t.label}>
                        {tr.widget.total} {formatTrafficBytes(netSum)}
                      </span>
                      {config.trafficTotalMode === 'session' && (
                        <button
                          type="button"
                          data-no-drag="true"
                          onMouseDown={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}
                          onClick={resetTotals}
                          title={tr.widget.resetSessionTotals}
                          className={`no-drag cursor-pointer rounded p-0.5 transition-colors ${t.pillIdle}`}
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {config.modules.disk && metrics.disk && (
              <div
                title={tr.widget.diskTotalTooltip(
                  totalModeLabel,
                  formatTrafficBytes(metrics.disk.readTotal),
                  formatTrafficBytes(metrics.disk.writeTotal),
                  formatTrafficBytes(diskSum),
                )}
                className={`flex flex-col gap-0.5 border-t pt-1.5 ${t.dividerTop}`}
              >
                <div className="flex items-center justify-between">
                  <div className={`flex items-center gap-1 ${t.value}`}>
                    <HardDrive className={`h-3.5 w-3.5 ${t.diskIcon}`} />
                    <span className={`text-[10px] ${t.muted}`}>R</span>
                    <span className="tabular-nums">{formatSpeed(metrics.disk.readRate)}</span>
                  </div>
                  <div className={`flex items-center gap-1 ${t.value}`}>
                    <span className={`text-[10px] ${t.muted}`}>W</span>
                    <span className="tabular-nums">{formatSpeed(metrics.disk.writeRate)}</span>
                  </div>
                </div>
                {config.showTrafficTotals && (
                  <div className={`flex items-center justify-between text-[10px] tabular-nums ${t.muted}`}>
                    <span className="truncate">
                      R {formatTrafficBytes(metrics.disk.readTotal)} · W{' '}
                      {formatTrafficBytes(metrics.disk.writeTotal)}
                    </span>
                    <span className={`shrink-0 ${t.label}`}>
                      {tr.widget.total} {formatTrafficBytes(diskSum)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {config.modules.temp && sensors.length > 0 && (
              <div className={`flex flex-col gap-1 border-t pt-1.5 ${t.dividerTop}`}>
                {sensors.map((s) => (
                  <div
                    key={s.id}
                    title={tr.widget.tempTooltip(
                      s.label,
                      formatTemp(s.value),
                      formatTemp(s.peak),
                      tr.tempCategories[s.category],
                    )}
                    className="flex items-center justify-between gap-1.5"
                  >
                    <div className={`flex min-w-0 items-center gap-1.5 ${t.label}`}>
                      <Thermometer className={`h-3.5 w-3.5 shrink-0 ${t.tempIcon}`} />
                      {showDetailedTemp && (
                        <span className={`shrink-0 rounded px-1 py-0.2 text-[9px] ${t.catBadge}`}>
                          {tr.tempCategories[s.category]}
                        </span>
                      )}
                      <span className="truncate">
                        {showDetailedTemp ? s.label : shortSensorLabel(s.label)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                      {showDetailedTemp && (
                        <span className={`text-[10px] ${t.muted}`}>
                          {tr.widget.tempPeak} {formatTemp(s.peak)}
                        </span>
                      )}
                      <span
                        className={`font-semibold ${thresholdTextClass(
                          getThresholdLevel(s.value, s.warning ?? 70, s.critical ?? 85),
                          config.theme,
                        )}`}
                      >
                        {formatTemp(s.value)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {config.modules.appMem && metrics.appMem && (
              <div
                title={tr.widget.appTooltip(
                  formatProcessCpu(metrics.appMem.cpuPercent),
                  formatProcessCpu(metrics.appMem.electronCpuPercent),
                  formatProcessCpu(metrics.appMem.collectorCpuPercent),
                  formatBytes(metrics.appMem.totalBytes),
                  formatBytes(metrics.appMem.electronBytes),
                  formatBytes(metrics.appMem.collectorBytes),
                  metrics.appMem.collectorBytes > 0,
                )}
                className={`flex items-center justify-between border-t pt-1.5 ${t.dividerTop}`}
              >
                <div className={`flex min-w-0 items-center gap-1.5 ${t.label}`}>
                  <AppWindow className={`h-3.5 w-3.5 shrink-0 ${t.appIcon}`} />
                  <span className="font-medium">{tr.common.app}</span>
                  {!config.compact && metrics.appMem.collectorBytes > 0 && (
                    <span className={`truncate tabular-nums text-[10px] ${t.muted}`}>
                      {tr.widget.appCollectorInline(formatBytes(metrics.appMem.collectorBytes))}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                  <span className={`font-semibold ${t.cpuTag}`}>
                    {formatProcessCpu(metrics.appMem.cpuPercent)}
                  </span>
                  <span className={`font-semibold ${t.value}`}>
                    {formatBytes(metrics.appMem.totalBytes)}
                  </span>
                </div>
              </div>
            )}

            {config.modules.topProcesses && (
              <div className={`flex flex-col gap-1.5 border-t pt-1.5 ${t.dividerTop}`}>
                <div className="flex items-center justify-between gap-1">
                  <div className={`flex items-center gap-1 ${t.label}`}>
                    <ListOrdered className={`h-3.5 w-3.5 shrink-0 ${t.procIcon}`} />
                    <span className="font-medium">{tr.widget.topProcessesTitle}</span>
                  </div>
                  <div
                    data-no-drag="true"
                    onMouseDown={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    className="no-drag flex items-center gap-0.5 text-[10px]"
                  >
                    {(
                      [
                        ['both', tr.widget.viewBoth],
                        ['cpu', tr.widget.viewCpu],
                        ['mem', tr.widget.viewMem],
                      ] as const
                    ).map(([view, label]) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setTopProcessView(view)}
                        className={`cursor-pointer rounded px-1 py-0.5 transition-colors ${
                          config.topProcessView === view ? t.pillActive : t.pillIdle
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={toggleTopProcessCount}
                      title={tr.widget.toggleTopCountTitle}
                      className={`cursor-pointer rounded px-1 py-0.5 tabular-nums transition-colors ${t.pillActive}`}
                    >
                      T{config.topProcessCount}
                    </button>
                  </div>
                </div>

                {!metrics.topProcesses ? (
                  <div className={`text-[10px] ${t.muted}`}>{tr.widget.collectingProcesses}</div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {(config.topProcessView === 'both' || config.topProcessView === 'cpu') && (
                      <div className="flex flex-col gap-0.5">
                        {config.topProcessView === 'both' && (
                          <div className={`text-[10px] font-semibold ${t.cpuTag}`}>
                            {tr.widget.cpuTop(config.topProcessCount)}
                          </div>
                        )}
                        {renderProcessList(metrics.topProcesses.byCpu, 'cpu')}
                      </div>
                    )}

                    {(config.topProcessView === 'both' || config.topProcessView === 'mem') && (
                      <div
                        className={`flex flex-col gap-0.5 ${
                          config.topProcessView === 'both' ? `border-t pt-1 ${t.dividerTop}` : ''
                        }`}
                      >
                        {config.topProcessView === 'both' && (
                          <div className={`text-[10px] font-semibold ${t.memTag}`}>
                            {tr.widget.memTop(config.topProcessCount)}
                          </div>
                        )}
                        {renderProcessList(metrics.topProcesses.byMem, 'mem')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Subtle warning indicator if connection dropped after initial data */}
        {metrics && status && status.state !== 'connected' && (
          <span
            title={status.message}
            className={`absolute -left-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ${
              isLight ? 'ring-white' : 'ring-slate-900'
            }`}
          />
        )}
      </div>
    </div>
  );
};
