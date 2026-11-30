import { getTranslations } from '../../src/shared/i18n';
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
    const tr = getTranslations(this.config.language).collector;
    this.callbacks.onStatus('starting', tr.connectingApi, baseUrl);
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

  private validateBaseUrl(baseUrl: string): void {
    let parsed: URL;
    try {
      parsed = new URL(baseUrl);
    } catch {
      throw new Error(getTranslations(this.config.language).collector.apiInvalidUrl);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(getTranslations(this.config.language).collector.apiInvalidUrl);
    }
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
    throw new Error(getTranslations(this.config.language).collector.apiVersionError);
  }

  private async tick(): Promise<void> {
    if (this.stopped || this.inFlight) return;
    this.inFlight = true;
    const baseUrl = this.getBaseUrl();
    const tr = getTranslations(this.config.language).collector;

    try {
      this.validateBaseUrl(baseUrl);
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
        throw new Error(tr.apiEmptyError);
      }

      this.callbacks.onStatus(
        'connected',
        tr.apiConnected(this.apiVersion),
        baseUrl,
        this.apiVersion,
      );
      this.callbacks.onPayload(payload);
    } catch (err) {
      this.apiVersion = null;
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus('reconnecting', tr.apiFailed(msg), baseUrl);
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
