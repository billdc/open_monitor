export type LayoutMode = 'horizontal' | 'vertical';
export type ThemeMode = 'dark' | 'light';
export type LanguageMode = 'zh' | 'en';
export type SourceMode = 'local' | 'api';
export type DisplayServer = 'windows' | 'wayland' | 'x11' | 'other';
export type TopProcessCount = 5 | 10;
export type TopProcessView = 'both' | 'cpu' | 'mem';
export type TrafficTotalMode = 'session' | 'boot';
export type TempCategory = 'cpu' | 'gpu' | 'disk' | 'other';

export interface EnabledModules {
  cpu: boolean;
  mem: boolean;
  network: boolean;
  disk: boolean;
  temp: boolean;
  gpu: boolean;
  appMem: boolean;
  topProcesses: boolean;
}

export interface SourceConfig {
  mode: SourceMode;
  apiUrl: string;
  apiPassword: string;
  glancesPath: string;
}

export interface MonitorConfig {
  language: LanguageMode;
  layout: LayoutMode;
  theme: ThemeMode;
  alwaysOnTop: boolean;
  locked: boolean;
  opacity: number;
  compact: boolean;
  showSparklines: boolean;
  showTrafficTotals: boolean;
  trafficTotalMode: TrafficTotalMode;
  detailedTemp: boolean;
  refreshInterval: number;
  windowPosition: { x: number; y: number } | null;
  modules: EnabledModules;
  networkInterface: string; // 'auto' or exact interface name
  diskDevice: string; // 'all' or exact disk name
  selectedSensors: string[]; // empty means auto pick
  topProcessCount: TopProcessCount;
  topProcessView: TopProcessView;
  source: SourceConfig;
}

export interface CpuMetrics {
  total: number;
  user: number;
  system: number;
  cores: number;
}

export interface MemMetrics {
  percent: number;
  used: number;
  total: number;
}

export interface NetworkMetrics {
  rxRate: number;
  txRate: number;
  rxTotal: number;
  txTotal: number;
  activeInterfaces: string[];
  allInterfaces: string[];
}

export interface DiskMetrics {
  readRate: number;
  writeRate: number;
  readTotal: number;
  writeTotal: number;
  allDisks: string[];
}

export interface GpuMetrics {
  id: string;
  name: string;
  util: number;
  memPercent: number;
  temp: number | null;
  fanSpeed: number | null;
}

export interface TempSensor {
  id: string;
  label: string;
  value: number;
  peak: number;
  unit: string;
  source: 'sensor' | 'gpu';
  category: TempCategory;
  warning?: number | null;
  critical?: number | null;
}

export interface AppMemoryMetrics {
  totalBytes: number;
  electronBytes: number;
  collectorBytes: number;
  cpuPercent: number;
  electronCpuPercent: number;
  collectorCpuPercent: number;
}

export interface ProcessItem {
  name: string;
  count: number;
  cpuPercent: number;
  memPercent: number;
  rssBytes: number;
}

export interface TopProcessesMetrics {
  byCpu: ProcessItem[];
  byMem: ProcessItem[];
}

export interface MetricsSnapshot {
  timestamp: number;
  cpu: CpuMetrics | null;
  mem: MemMetrics | null;
  network: NetworkMetrics | null;
  disk: DiskMetrics | null;
  gpus: GpuMetrics[];
  sensors: TempSensor[];
  appMem: AppMemoryMetrics | null;
  topProcesses: TopProcessesMetrics | null;
}

export interface CollectorStatus {
  state: 'starting' | 'connected' | 'reconnecting' | 'error';
  mode: SourceMode;
  message: string;
  target: string;
  platform: string;
  displayServer: DisplayServer;
  apiVersion?: number;
}

export interface MonitorAPI {
  getConfig: () => Promise<MonitorConfig>;
  updateConfig: (patch: Partial<MonitorConfig>) => Promise<MonitorConfig>;
  getStatus: () => Promise<CollectorStatus>;
  getLatestMetrics: () => Promise<MetricsSnapshot | null>;
  restartCollector: () => Promise<void>;
  resetTrafficTotals: () => Promise<void>;
  openSettings: () => Promise<void>;
  minimizeSettings: () => Promise<void>;
  closeSettings: () => Promise<void>;
  resetWidgetPosition: () => Promise<void>;
  openConfigFolder: () => Promise<void>;
  getConfigPath: () => Promise<string>;
  resizeWidget: (width: number, height: number) => void;
  startWidgetDrag: () => void;
  moveWidgetDrag: (dx: number, dy: number) => void;
  endWidgetDrag: () => void;
  quitApp: () => Promise<void>;
  onMetrics: (cb: (data: MetricsSnapshot) => void) => () => void;
  onConfig: (cb: (cfg: MonitorConfig) => void) => () => void;
  onStatus: (cb: (status: CollectorStatus) => void) => () => void;
}

export const DEFAULT_CONFIG: MonitorConfig = {
  language: 'en',
  layout: 'horizontal',
  theme: 'dark',
  alwaysOnTop: true,
  locked: false,
  opacity: 0.9,
  compact: false,
  showSparklines: true,
  showTrafficTotals: true,
  trafficTotalMode: 'session',
  detailedTemp: false,
  refreshInterval: 1,
  windowPosition: null,
  modules: {
    cpu: true,
    mem: true,
    network: true,
    disk: true,
    temp: true,
    gpu: true,
    appMem: false,
    topProcesses: true,
  },
  networkInterface: 'auto',
  diskDevice: 'all',
  selectedSensors: [],
  topProcessCount: 5,
  topProcessView: 'both',
  source: {
    mode: 'local',
    apiUrl: 'http://127.0.0.1:61208',
    apiPassword: '',
    glancesPath: '',
  },
};

declare global {
  interface Window {
    monitorAPI: MonitorAPI;
  }
}
