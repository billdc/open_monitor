import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { DEFAULT_CONFIG, type MonitorConfig } from '../src/shared/types';

export function getConfigPath(): string {
  // If running in portable mode (portable.flag next to executable) or local config exists, use it
  const execDir = app.isPackaged
    ? (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe')))
    : process.cwd();
  const portableFlag = path.join(execDir, 'portable.flag');
  if (fs.existsSync(portableFlag)) {
    return path.join(execDir, 'config.local.json');
  }
  return path.join(app.getPath('userData'), 'config.json');
}

function mergeConfig(raw: Partial<MonitorConfig> | null | undefined): MonitorConfig {
  const input = raw ?? {};
  return {
    ...DEFAULT_CONFIG,
    ...input,
    theme: input.theme === 'light' ? 'light' : 'dark',
    opacity:
      typeof input.opacity === 'number' && Number.isFinite(input.opacity)
        ? Math.max(0.2, Math.min(1, input.opacity))
        : DEFAULT_CONFIG.opacity,
    refreshInterval:
      typeof input.refreshInterval === 'number' && [1, 2, 3, 5].includes(input.refreshInterval)
        ? input.refreshInterval
        : DEFAULT_CONFIG.refreshInterval,
    modules: {
      ...DEFAULT_CONFIG.modules,
      ...(input.modules ?? {}),
    },
    source: {
      ...DEFAULT_CONFIG.source,
      ...(input.source ?? {}),
    },
    selectedSensors: Array.isArray(input.selectedSensors)
      ? input.selectedSensors.filter((s): s is string => typeof s === 'string')
      : DEFAULT_CONFIG.selectedSensors,
    topProcessCount: input.topProcessCount === 10 ? 10 : 5,
    topProcessView:
      input.topProcessView === 'cpu' ||
      input.topProcessView === 'mem' ||
      input.topProcessView === 'both'
        ? input.topProcessView
        : DEFAULT_CONFIG.topProcessView,
  };
}

export function loadConfig(): MonitorConfig {
  const file = getConfigPath();
  try {
    if (!fs.existsSync(file)) {
      return mergeConfig(null);
    }
    const text = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(text) as Partial<MonitorConfig>;
    return mergeConfig(parsed);
  } catch {
    return mergeConfig(null);
  }
}

export function saveConfig(config: MonitorConfig): MonitorConfig {
  const normalized = mergeConfig(config);
  const file = getConfigPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmpFile = `${file}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(normalized, null, 2), 'utf-8');
  fs.renameSync(tmpFile, file);
  return normalized;
}
