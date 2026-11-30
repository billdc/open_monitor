import { spawn, type ChildProcessByStdio } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import type { Readable } from 'node:stream';
import { app } from 'electron';
import { getTranslations } from '../../src/shared/i18n';
import type { MonitorConfig } from '../../src/shared/types';
import type { RawGlancesPayload } from './normalizer';

interface ResolvedCommand {
  command: string;
  args: string[];
  resolvedLabel: string;
}

function findBridgeScript(): string | null {
  const candidates = [
    path.join(process.cwd(), 'scripts', 'glances-bridge.py'),
    path.join(app.getAppPath(), 'scripts', 'glances-bridge.py'),
    path.join(__dirname, '..', 'scripts', 'glances-bridge.py'),
  ];
  if (app.isPackaged) {
    candidates.push(path.join(process.resourcesPath, 'scripts', 'glances-bridge.py'));
  }
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function findVenvExecutable(winRel: string, unixRel: string): string | null {
  const rel = process.platform === 'win32' ? winRel : unixRel;
  const candidates = [
    path.join(process.cwd(), rel),
    path.join(app.getAppPath(), rel),
  ];
  if (app.isPackaged) {
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
    if (portableDir) {
      candidates.push(path.join(portableDir, rel));
      candidates.push(path.resolve(portableDir, '..', rel));
    }
    const exeDir = path.dirname(app.getPath('exe'));
    candidates.push(path.join(exeDir, rel));
    candidates.push(path.resolve(exeDir, '..', rel));
    candidates.push(path.resolve(exeDir, '..', '..', rel));
    candidates.push(path.join(process.resourcesPath, rel));
  }
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export function resolveGlancesCommand(
  customPath: string,
  plugins: string,
  interval: string,
): ResolvedCommand {
  const bridgeScript = findBridgeScript();
  const trimmed = customPath.trim();

  // If user specified a custom python executable, run bridge with it
  if (trimmed && /python(\d+(\.\d+)*)?(\.exe)?$/i.test(path.basename(trimmed)) && bridgeScript) {
    return {
      command: trimmed,
      args: [bridgeScript, '--plugins', plugins, '--interval', interval],
      resolvedLabel: `${trimmed} (bridge)`,
    };
  }

  // If user specified a custom glances binary, invoke it directly
  if (trimmed) {
    return {
      command: trimmed,
      args: [
        '--disable-check-update',
        '--disable-plugin',
        'all',
        '--enable-plugin',
        plugins,
        '--stdout-json',
        plugins,
        '-t',
        interval,
      ],
      resolvedLabel: trimmed,
    };
  }

  // Prefer project-local .venv python + glances-bridge.py (works around Glances 4.5.x stdout-json exit bug)
  const venvPython = findVenvExecutable(
    path.join('.venv', 'Scripts', 'python.exe'),
    path.join('.venv', 'bin', 'python'),
  );
  if (venvPython && bridgeScript) {
    return {
      command: venvPython,
      args: [bridgeScript, '--plugins', plugins, '--interval', interval],
      resolvedLabel: venvPython,
    };
  }

  // Fallback to system python3/python + bridge if available
  if (bridgeScript) {
    const sysPython = process.platform === 'win32' ? 'python' : 'python3';
    return {
      command: sysPython,
      args: [bridgeScript, '--plugins', plugins, '--interval', interval],
      resolvedLabel: `${sysPython} (PATH)`,
    };
  }

  // Final fallback: glances CLI directly
  const venvGlances = findVenvExecutable(
    path.join('.venv', 'Scripts', 'glances.exe'),
    path.join('.venv', 'bin', 'glances'),
  );
  const cmd = venvGlances ?? (process.platform === 'win32' ? 'glances.exe' : 'glances');
  return {
    command: cmd,
    args: [
      '--disable-check-update',
      '--disable-plugin',
      'all',
      '--enable-plugin',
      plugins,
      '--stdout-json',
      plugins,
      '-t',
      interval,
    ],
    resolvedLabel: venvGlances ?? 'glances (PATH)',
  };
}

export function getRequiredPlugins(config: MonitorConfig): string[] {
  const plugins = new Set<string>();
  if (config.modules.cpu) plugins.add('cpu');
  if (config.modules.mem) plugins.add('mem');
  if (config.modules.network) plugins.add('network');
  if (config.modules.disk) plugins.add('diskio');
  if (config.modules.temp) {
    plugins.add('sensors');
    plugins.add('gpu');
  }
  if (config.modules.gpu) {
    plugins.add('gpu');
  }
  if (config.modules.topProcesses && config.layout === 'vertical') {
    plugins.add('processlist');
  }
  if (plugins.size === 0) {
    plugins.add('cpu');
  }
  return Array.from(plugins);
}

export interface LocalCollectorCallbacks {
  onPayload: (payload: RawGlancesPayload) => void;
  onStatus: (
    state: 'starting' | 'connected' | 'reconnecting' | 'error',
    message: string,
    target: string,
  ) => void;
}

export class LocalGlancesCollector {
  private child: ChildProcessByStdio<null, Readable, Readable> | null = null;
  private rl: readline.Interface | null = null;
  private stopped = false;
  private retryTimer: NodeJS.Timeout | null = null;
  private retryCount = 0;
  private config: MonitorConfig;
  private callbacks: LocalCollectorCallbacks;

  constructor(config: MonitorConfig, callbacks: LocalCollectorCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  start(): void {
    this.stopped = false;
    this.retryCount = 0;
    this.spawnProcess();
  }

  stop(): void {
    this.stopped = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.cleanupChild();
  }

  private spawnProcess(): void {
    if (this.stopped) return;
    this.cleanupChild();

    const plugins = getRequiredPlugins(this.config).join(',');
    const interval = String(this.config.refreshInterval || 1);
    const { command, args, resolvedLabel } = resolveGlancesCommand(
      this.config.source.glancesPath,
      plugins,
      interval,
    );

    const tr = getTranslations(this.config.language).collector;
    this.callbacks.onStatus('starting', tr.startingLocal, resolvedLabel);

    let child: ChildProcessByStdio<null, Readable, Readable>;
    try {
      child = spawn(command, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PYTHONUNBUFFERED: '1',
          PYTHONIOENCODING: 'utf-8',
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus('error', tr.localStartFailed(msg), resolvedLabel);
      this.scheduleRetry();
      return;
    }

    this.child = child;
    let stderrTail = '';

    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8').trim();
      if (text) {
        stderrTail = text.slice(-240);
      }
    });

    this.rl = readline.createInterface({ input: child.stdout });
    let receivedFirst = false;

    this.rl.on('line', (line: string) => {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('{')) return;
      try {
        const parsed = JSON.parse(trimmed) as RawGlancesPayload;
        if (!receivedFirst) {
          receivedFirst = true;
          this.retryCount = 0;
          this.callbacks.onStatus(
            'connected',
            getTranslations(this.config.language).collector.localRunning,
            resolvedLabel,
          );
        }
        this.callbacks.onPayload(parsed);
      } catch {
        // Ignore non-JSON lines
      }
    });

    child.on('error', (err) => {
      if (this.stopped) return;
      const curTr = getTranslations(this.config.language).collector;
      const hint =
        (err as NodeJS.ErrnoException).code === 'ENOENT'
          ? curTr.localNotFound
          : err.message;
      this.callbacks.onStatus('error', hint, resolvedLabel);
      this.scheduleRetry();
    });

    child.on('exit', (code, signal) => {
      if (this.stopped) return;
      if (this.child === child) {
        this.child = null;
      }
      const detail = stderrTail ? ` (${stderrTail})` : '';
      const curTr = getTranslations(this.config.language).collector;
      this.callbacks.onStatus(
        'reconnecting',
        curTr.localExited(String(code ?? signal ?? 'unknown'), detail),
        resolvedLabel,
      );
      this.scheduleRetry();
    });
  }

  private scheduleRetry(): void {
    if (this.stopped || this.retryTimer) return;
    this.retryCount += 1;
    const delayMs = Math.min(15000, 1500 * this.retryCount);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.spawnProcess();
    }, delayMs);
  }

  private cleanupChild(): void {
    if (this.rl) {
      this.rl.removeAllListeners();
      this.rl.close();
      this.rl = null;
    }
    const child = this.child;
    this.child = null;
    if (!child) return;

    child.removeAllListeners();
    try {
      if (process.platform === 'win32' && child.pid) {
        spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore',
        });
      } else {
        child.kill('SIGTERM');
      }
    } catch {
      // Ignore already exited
    }
  }
}
