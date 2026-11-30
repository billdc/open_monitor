import type { MonitorConfig } from '../../src/shared/types';
import type { RawGlancesPayload } from './normalizer';
import { getRequiredPlugins } from './stdout';

export interface ApiCollectorCallbacks {
  onPayload: (payload: RawGlancesPayload) => void;
  onStatus: (
    state: 'starting' | 'connected' | 'reconnecting' | 'error',
    message: string,
    target: string,
    apiVersion?: number,
  ) => void;
}

export class ApiGlancesCollector {
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;
  private inFlight = false;
  private apiVersion: number | null = null;
  private config: MonitorConfig;
  private callbacks: ApiCollectorCallbacks;

  constructor(config: MonitorConfig, callbacks: ApiCollectorCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  start(): void {
    this.stopped = false;
    this.apiVersion = null;
    const baseUrl = this.getBaseUrl();
    this.callbacks.onStatus('starting', '正在连接 Glances REST API…', baseUrl);
    void this.tick();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private getBaseUrl(): string {
    const raw = (this.config.source.apiUrl || 'http://127.0.0.1:61208').trim();
    return raw.replace(/\/+$/, '');
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const pwd = this.config.source.apiPassword;
    if (pwd) {
      const token = Buffer.from(`glances:${pwd}`, 'utf-8').toString('base64');
      headers.Authorization = `Basic ${token}`;
    }
    return headers;
  }

  private async fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(url, {
        headers: this.getHeaders(),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  private async detectApiVersion(baseUrl: string): Promise<number> {
    for (const ver of [4, 5]) {
      try {
        await this.fetchJson(`${baseUrl}/api/${ver}/status`);
        return ver;
      } catch {
        // Try next version
      }
    }
    throw new Error('无法访问 /api/4 或 /api/5，请确认 Glances 已以 -w/-s 模式运行');
  }

  private async tick(): Promise<void> {
    if (this.stopped || this.inFlight) return;
    this.inFlight = true;
    const baseUrl = this.getBaseUrl();

    try {
      if (this.apiVersion === null) {
        this.apiVersion = await this.detectApiVersion(baseUrl);
      }

      const plugins = getRequiredPlugins(this.config);
      const entries = await Promise.all(
        plugins.map(async (plugin) => {
          try {
            const data = await this.fetchJson(
              `${baseUrl}/api/${this.apiVersion}/${plugin}`,
            );
            return [plugin, data] as const;
          } catch {
            return [plugin, null] as const;
          }
        }),
      );

      const payload: RawGlancesPayload = {};
      let okCount = 0;
      for (const [plugin, data] of entries) {
        if (data !== null) {
          okCount += 1;
          (payload as Record<string, unknown>)[plugin] = data;
        }
      }

      if (okCount === 0) {
        throw new Error('接口返回为空，连接可能已断开');
      }

      this.callbacks.onStatus(
        'connected',
        `已连接 Glances API v${this.apiVersion}`,
        baseUrl,
        this.apiVersion,
      );
      this.callbacks.onPayload(payload);
    } catch (err) {
      this.apiVersion = null;
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus('reconnecting', `连接失败: ${msg}`, baseUrl);
    } finally {
      this.inFlight = false;
      if (!this.stopped) {
        const intervalMs = Math.max(1000, (this.config.refreshInterval || 1) * 1000);
        this.timer = setTimeout(() => {
          void this.tick();
        }, intervalMs);
      }
    }
  }
}
