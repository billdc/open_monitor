export function formatSpeed(bytesPerSec: number): string {
  const safe = Number.isFinite(bytesPerSec) && bytesPerSec > 0 ? bytesPerSec : 0;
  if (safe < 1024) {
    return `${Math.round(safe)} B/s`;
  }
  const kb = safe / 1024;
  if (kb < 1024) {
    return `${kb >= 100 ? kb.toFixed(0) : kb.toFixed(1)} K/s`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)} M/s`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} G/s`;
}

export function formatBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe === 0) return '0M';
  const gb = safe / (1024 ** 3);
  if (gb >= 100) return `${gb.toFixed(0)}G`;
  if (gb >= 1) return `${gb.toFixed(1)}G`;
  const mb = safe / (1024 ** 2);
  if (mb < 1) return '<1M';
  return `${Math.round(mb)}M`;
}

export function formatTrafficBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  if (safe < 1024) return `${Math.round(safe)}B`;
  const kb = safe / 1024;
  if (kb < 1024) return `${kb >= 100 ? kb.toFixed(0) : kb.toFixed(1)}K`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)}M`;
  const gb = mb / 1024;
  if (gb < 1024) return `${gb >= 100 ? gb.toFixed(0) : gb.toFixed(1)}G`;
  const tb = gb / 1024;
  return `${tb >= 100 ? tb.toFixed(0) : tb.toFixed(2)}T`;
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return `${safe >= 99.5 ? '100' : safe.toFixed(0)}%`;
}

export function formatProcessCpu(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  if (safe >= 99.5) return '100%';
  if (safe >= 10) return `${safe.toFixed(0)}%`;
  return `${safe.toFixed(1)}%`;
}

export function formatTemp(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${Math.round(safe)}°C`;
}

export type ThresholdLevel = 'normal' | 'warn' | 'danger';

export function getThresholdLevel(
  value: number,
  warnAt: number,
  dangerAt: number,
): ThresholdLevel {
  if (value >= dangerAt) return 'danger';
  if (value >= warnAt) return 'warn';
  return 'normal';
}

export function thresholdTextClass(
  level: ThresholdLevel,
  theme: 'dark' | 'light' = 'dark',
): string {
  if (theme === 'light') {
    switch (level) {
      case 'danger':
        return 'text-rose-600';
      case 'warn':
        return 'text-amber-600';
      default:
        return 'text-slate-900';
    }
  }
  switch (level) {
    case 'danger':
      return 'text-rose-400';
    case 'warn':
      return 'text-amber-300';
    default:
      return 'text-slate-100';
  }
}

export function thresholdBarClass(level: ThresholdLevel, normalClass: string): string {
  switch (level) {
    case 'danger':
      return 'bg-rose-500';
    case 'warn':
      return 'bg-amber-400';
    default:
      return normalClass;
  }
}
