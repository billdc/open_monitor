import type {
  CollectorStatus,
  DisplayServer,
  MetricsSnapshot,
  MonitorConfig,
} from '../../src/shared/types';
import { ApiGlancesCollector } from './api';
import { normalizeGlancesPayload, type RawGlancesPayload } from './normalizer';
import { getRequiredPlugins, LocalGlancesCollector } from './stdout';

export function detectDisplayServer(): DisplayServer {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'linux') {
    const sessionType = (process.env.XDG_SESSION_TYPE ?? '').toLowerCase();
    if (sessionType === 'wayland' || process.env.WAYLAND_DISPLAY) return 'wayland';
    if (sessionType === 'x11' || process.env.DISPLAY) return 'x11';
  }
  return 'other';
}

function getCollectorFingerprint(config: MonitorConfig): string {
  return JSON.stringify({
    mode: config.source.mode,
    apiUrl: config.source.apiUrl,
    apiPassword: config.source.apiPassword,
    glancesPath: config.source.glancesPath,
    refreshInterval: config.refreshInterval,
    plugins: getRequiredPlugins(config).sort(),
  });
}

export class CollectorManager {
  private config: MonitorConfig;
  private localCollector: LocalGlancesCollector | null = null;
  private apiCollector: ApiGlancesCollector | null = null;
  private fingerprint = '';
  private lastRaw: RawGlancesPayload | null = null;
  private latestSnapshot: MetricsSnapshot | null = null;
  private status: CollectorStatus;
  private onMetricsCb: (snapshot: MetricsSnapshot) => void;
  private onStatusCb: (status: CollectorStatus) => void;
  private getAppMemoryCb?: () => number;

  constructor(
    config: MonitorConfig,
    onMetrics: (snapshot: MetricsSnapshot) => void,
    onStatus: (status: CollectorStatus) => void,
    getAppMemory?: () => number,
  ) {
    this.config = config;
    this.onMetricsCb = onMetrics;
    this.onStatusCb = onStatus;
    this.getAppMemoryCb = getAppMemory;
    this.status = {
      state: 'starting',
      mode: config.source.mode,
      message: '初始化中…',
      target: '',
      platform: process.platform,
      displayServer: detectDisplayServer(),
    };
  }

  start(): void {
    this.fingerprint = getCollectorFingerprint(this.config);
    this.stopInner();

    if (this.config.source.mode === 'api') {
      this.apiCollector = new ApiGlancesCollector(this.config, {
        onPayload: (raw) => this.handlePayload(raw),
        onStatus: (state, message, target, apiVersion) =>
          this.updateStatus({ state, mode: 'api', message, target, apiVersion }),
      });
      this.apiCollector.start();
    } else {
      this.localCollector = new LocalGlancesCollector(this.config, {
        onPayload: (raw) => this.handlePayload(raw),
        onStatus: (state, message, target) =>
          this.updateStatus({ state, mode: 'local', message, target }),
      });
      this.localCollector.start();
    }
  }

  updateConfig(nextConfig: MonitorConfig): void {
    this.config = nextConfig;
    const nextFp = getCollectorFingerprint(nextConfig);
    if (nextFp !== this.fingerprint) {
      this.start();
    } else if (this.lastRaw) {
      // Re-normalize immediately when filter options (network/disk/sensors) change
      this.handlePayload(this.lastRaw);
    }
  }

  restart(): void {
    this.start();
  }

  stop(): void {
    this.stopInner();
  }

  getStatus(): CollectorStatus {
    return this.status;
  }

  getLatestMetrics(): MetricsSnapshot | null {
    return this.latestSnapshot;
  }

  private stopInner(): void {
    if (this.localCollector) {
      this.localCollector.stop();
      this.localCollector = null;
    }
    if (this.apiCollector) {
      this.apiCollector.stop();
      this.apiCollector = null;
    }
  }

  private handlePayload(raw: RawGlancesPayload): void {
    this.lastRaw = raw;
    const electronMemBytes =
      this.config.modules.appMem && this.getAppMemoryCb ? this.getAppMemoryCb() : null;
    const snapshot = normalizeGlancesPayload(raw, this.config, electronMemBytes);
    this.latestSnapshot = snapshot;
    this.onMetricsCb(snapshot);
  }

  private updateStatus(
    partial: Pick<CollectorStatus, 'state' | 'mode' | 'message' | 'target' | 'apiVersion'>,
  ): void {
    this.status = {
      ...this.status,
      ...partial,
    };
    this.onStatusCb(this.status);
  }
}
