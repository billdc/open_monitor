import { getTranslations } from '../../src/shared/i18n';
import type {
  CollectorStatus,
  DisplayServer,
  MetricsSnapshot,
  MonitorConfig,
} from '../../src/shared/types';
import { ApiGlancesCollector } from './api';
import {
  CollectorRuntimeState,
  normalizeGlancesPayload,
  type AppSelfUsage,
  type RawGlancesPayload,
} from './normalizer';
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

function getSourceTargetFingerprint(config: MonitorConfig): string {
  return JSON.stringify({
    mode: config.source.mode,
    apiUrl: config.source.apiUrl,
  });
}

export class CollectorManager {
  private config: MonitorConfig;
  private localCollector: LocalGlancesCollector | null = null;
  private apiCollector: ApiGlancesCollector | null = null;
  private fingerprint = '';
  private sourceTargetFp = '';
  private lastRaw: RawGlancesPayload | null = null;
  private latestSnapshot: MetricsSnapshot | null = null;
  private runtimeState = new CollectorRuntimeState();
  private status: CollectorStatus;
  private onMetricsCb: (snapshot: MetricsSnapshot) => void;
  private onStatusCb: (status: CollectorStatus) => void;
  private getAppUsageCb?: () => AppSelfUsage;

  constructor(
    config: MonitorConfig,
    onMetrics: (snapshot: MetricsSnapshot) => void,
    onStatus: (status: CollectorStatus) => void,
    getAppUsage?: () => AppSelfUsage,
  ) {
    this.config = config;
    this.onMetricsCb = onMetrics;
    this.onStatusCb = onStatus;
    this.getAppUsageCb = getAppUsage;
    this.status = {
      state: 'starting',
      mode: config.source.mode,
      message: getTranslations(config.language).collector.initializing,
      target: '',
      platform: process.platform,
      displayServer: detectDisplayServer(),
    };
  }

  start(): void {
    this.fingerprint = getCollectorFingerprint(this.config);
    const nextSourceFp = getSourceTargetFingerprint(this.config);
    if (this.sourceTargetFp && this.sourceTargetFp !== nextSourceFp) {
      this.runtimeState.resetAll();
    }
    this.sourceTargetFp = nextSourceFp;
    this.stopInner();

    if (this.config.source.mode === 'api') {
      this.apiCollector = new ApiGlancesCollector(this.config, {
        onPayload: (raw) => this.handlePayload(raw, true),
        onStatus: (state, message, target, apiVersion) =>
          this.updateStatus({ state, mode: 'api', message, target, apiVersion }),
      });
      this.apiCollector.start();
    } else {
      this.localCollector = new LocalGlancesCollector(this.config, {
        onPayload: (raw) => this.handlePayload(raw, true),
        onStatus: (state, message, target) =>
          this.updateStatus({ state, mode: 'local', message, target }),
      });
      this.localCollector.start();
    }
  }

  updateConfig(nextConfig: MonitorConfig): void {
    const prevLang = this.config.language;
    this.config = nextConfig;

    if (prevLang !== nextConfig.language && this.status.state === 'connected') {
      const tr = getTranslations(nextConfig.language).collector;
      const localizedMsg =
        this.status.mode === 'api' && this.status.apiVersion
          ? tr.apiConnected(this.status.apiVersion)
          : tr.localRunning;
      this.updateStatus({
        state: this.status.state,
        mode: this.status.mode,
        message: localizedMsg,
        target: this.status.target,
        apiVersion: this.status.apiVersion,
      });
    }

    const nextFp = getCollectorFingerprint(nextConfig);
    if (nextFp !== this.fingerprint) {
      this.start();
    } else if (this.lastRaw) {
      // Re-normalize immediately without advancing session traffic accumulators
      this.handlePayload(this.lastRaw, false);
    }
  }

  resetTrafficTotals(): void {
    this.runtimeState.resetTrafficTotals();
    if (this.lastRaw) {
      this.handlePayload(this.lastRaw, false);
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

  private handlePayload(raw: RawGlancesPayload, advanceCounters: boolean): void {
    this.lastRaw = raw;
    const appUsage =
      this.config.modules.appMem && this.getAppUsageCb ? this.getAppUsageCb() : null;
    const snapshot = normalizeGlancesPayload(
      raw,
      this.config,
      appUsage,
      this.runtimeState,
      advanceCounters,
    );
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
