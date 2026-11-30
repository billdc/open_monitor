import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  screen,
  shell,
  Tray,
} from 'electron';
import { getTranslations } from '../src/shared/i18n';
import type { CollectorStatus, MetricsSnapshot, MonitorConfig } from '../src/shared/types';
import { CollectorManager } from './collector';
import type { AppSelfUsage } from './collector/normalizer';
import { getConfigPath, loadConfig, saveConfig } from './config';

// Set stable app name / Linux WM_CLASS before ready
app.setName('floating-monitor');

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let config: MonitorConfig = loadConfig();
let widgetWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let collector: CollectorManager | null = null;
let isQuitting = false;
let savePositionTimer: NodeJS.Timeout | null = null;
const dragOrigins = new WeakMap<BrowserWindow, { x: number; y: number }>();

function resolveAssetPath(...parts: string[]): string {
  const candidates = [
    path.join(process.resourcesPath, ...parts),
    path.join(app.getAppPath(), ...parts),
    path.join(process.cwd(), ...parts),
    path.join(__dirname, '..', ...parts),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function loadAppIcon() {
  const iconPath = resolveAssetPath('assets', 'icon.png');
  const img = nativeImage.createFromPath(iconPath);
  if (img.isEmpty()) {
    return nativeImage.createEmpty();
  }
  return img;
}

function getRendererUrl(hash: 'widget' | 'settings'): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl}#${hash}`;
  }
  return '';
}

function loadWindowPage(win: BrowserWindow, hash: 'widget' | 'settings'): void {
  const devUrl = getRendererUrl(hash);
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    const htmlPath = path.join(__dirname, '..', 'dist', 'index.html');
    void win.loadFile(htmlPath, { hash });
  }
}

function clampPositionToDisplays(
  pos: { x: number; y: number } | null,
  width: number,
  height: number,
): { x: number; y: number } {
  const displays = screen.getAllDisplays();
  if (pos) {
    const visible = displays.some((d) => {
      const b = d.workArea;
      return (
        pos.x + width > b.x + 24 &&
        pos.x < b.x + b.width - 24 &&
        pos.y + height > b.y + 24 &&
        pos.y < b.y + b.height - 24
      );
    });
    if (visible) return pos;
  }
  const primary = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(primary.x + primary.width - width - 24),
    y: Math.round(primary.y + 24),
  };
}

function applyAlwaysOnTop(win: BrowserWindow, enabled: boolean): void {
  if (process.platform === 'win32') {
    win.setAlwaysOnTop(enabled, 'screen-saver');
  } else {
    win.setAlwaysOnTop(enabled, 'floating');
  }
}

function createWidgetWindow(): void {
  const initWidth = config.layout === 'horizontal' ? 540 : 254;
  const initHeight = config.layout === 'horizontal' ? 50 : 280;
  const pos = clampPositionToDisplays(config.windowPosition, initWidth, initHeight);

  const win = new BrowserWindow({
    x: pos.x,
    y: pos.y,
    width: initWidth,
    height: initHeight,
    minWidth: 80,
    minHeight: 28,
    title: '',
    frame: false,
    transparent: true,
    thickFrame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: config.alwaysOnTop,
    icon: loadAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (config.alwaysOnTop) {
    applyAlwaysOnTop(win, true);
  }

  // Only enable on Linux/macOS; on Windows this can interfere with transparent frameless styles
  if (process.platform !== 'win32') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  loadWindowPage(win, 'widget');

  win.on('move', () => {
    if (savePositionTimer) clearTimeout(savePositionTimer);
    savePositionTimer = setTimeout(() => {
      if (!widgetWindow || widgetWindow.isDestroyed()) return;
      const [x, y] = widgetWindow.getPosition();
      config = saveConfig({ ...config, windowPosition: { x, y } });
    }, 350);
  });

  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
      rebuildTrayMenu();
    }
  });

  win.on('closed', () => {
    widgetWindow = null;
  });

  widgetWindow = win;
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const tr = getTranslations(config.language);
  const win = new BrowserWindow({
    width: 700,
    height: 660,
    minWidth: 580,
    minHeight: 520,
    title: tr.settings.title,
    frame: false,
    transparent: true,
    thickFrame: false,
    resizable: false,
    hasShadow: false,
    autoHideMenuBar: true,
    center: true,
    icon: loadAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => {
    win.focus();
  });
  loadWindowPage(win, 'settings');

  win.on('closed', () => {
    settingsWindow = null;
  });

  settingsWindow = win;
}

function broadcast(channel: string, payload: unknown): void {
  for (const win of [widgetWindow, settingsWindow]) {
    if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  }
}

function applyConfigUpdate(patch: Partial<MonitorConfig>): MonitorConfig {
  const prevTheme = config.theme;
  const prevTop = config.alwaysOnTop;
  const prevLang = config.language;
  const next: MonitorConfig = {
    ...config,
    ...patch,
    modules: patch.modules ? { ...config.modules, ...patch.modules } : config.modules,
    source: patch.source ? { ...config.source, ...patch.source } : config.source,
  };
  config = saveConfig(next);

  if (config.theme !== prevTheme) {
    nativeTheme.themeSource = config.theme;
  }

  if (config.language !== prevLang && settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.setTitle(getTranslations(config.language).settings.title);
  }

  if (config.alwaysOnTop !== prevTop && widgetWindow && !widgetWindow.isDestroyed()) {
    applyAlwaysOnTop(widgetWindow, config.alwaysOnTop);
  }

  collector?.updateConfig(config);
  broadcast('config:changed', config);
  rebuildTrayMenu();
  return config;
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const tr = getTranslations(config.language).tray;
  tray.setToolTip(tr.tooltip);
  const visible = Boolean(widgetWindow && !widgetWindow.isDestroyed() && widgetWindow.isVisible());

  const menu = Menu.buildFromTemplate([
    {
      label: visible ? tr.hideWidget : tr.showWidget,
      click: () => {
        if (!widgetWindow || widgetWindow.isDestroyed()) {
          createWidgetWindow();
        } else if (widgetWindow.isVisible()) {
          widgetWindow.hide();
        } else {
          widgetWindow.show();
          if (config.alwaysOnTop) applyAlwaysOnTop(widgetWindow, true);
        }
        rebuildTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: tr.switchLayout(
        config.layout === 'horizontal' ? tr.layoutHorizontal : tr.layoutVertical,
      ),
      click: () => {
        applyConfigUpdate({
          layout: config.layout === 'horizontal' ? 'vertical' : 'horizontal',
        });
      },
    },
    {
      label: tr.switchTheme(config.theme === 'light' ? tr.themeLight : tr.themeDark),
      click: () => {
        applyConfigUpdate({
          theme: config.theme === 'light' ? 'dark' : 'light',
        });
      },
    },
    {
      label: tr.switchLanguage,
      click: () => {
        applyConfigUpdate({
          language: config.language === 'zh' ? 'en' : 'zh',
        });
      },
    },
    {
      label: tr.alwaysOnTop,
      type: 'checkbox',
      checked: config.alwaysOnTop,
      click: (item) => {
        applyConfigUpdate({ alwaysOnTop: item.checked });
      },
    },
    {
      label: tr.lockPosition,
      type: 'checkbox',
      checked: config.locked,
      click: (item) => {
        applyConfigUpdate({ locked: item.checked });
      },
    },
    { type: 'separator' },
    {
      label: tr.openSettings,
      click: () => openSettingsWindow(),
    },
    {
      label: tr.resetTotals,
      click: () => collector?.resetTrafficTotals(),
    },
    {
      label: tr.restartCollector,
      click: () => collector?.restart(),
    },
    {
      label: tr.resetPosition,
      click: () => resetWidgetPosition(),
    },
    { type: 'separator' },
    {
      label: tr.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
}

function createTray(): void {
  const icon = loadAppIcon();
  const trayIcon =
    process.platform === 'win32'
      ? icon.resize({ width: 16, height: 16 })
      : icon.resize({ width: 22, height: 22 });

  tray = new Tray(trayIcon);
  tray.setToolTip(getTranslations(config.language).tray.tooltip);
  tray.on('click', () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) {
      createWidgetWindow();
    } else if (widgetWindow.isVisible()) {
      widgetWindow.focus();
    } else {
      widgetWindow.show();
      if (config.alwaysOnTop) applyAlwaysOnTop(widgetWindow, true);
    }
    rebuildTrayMenu();
  });
  tray.on('double-click', () => {
    openSettingsWindow();
  });
  rebuildTrayMenu();
}

function resetWidgetPosition(): void {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  const [w, h] = widgetWindow.getSize();
  const pos = clampPositionToDisplays(null, w, h);
  widgetWindow.setPosition(pos.x, pos.y);
  config = saveConfig({ ...config, windowPosition: pos });
  broadcast('config:changed', config);
}

function registerIpcHandlers(): void {
  ipcMain.handle('config:get', () => config);
  ipcMain.handle('config:update', (_event, patch: Partial<MonitorConfig>) =>
    applyConfigUpdate(patch),
  );
  ipcMain.handle('collector:status', () => collector?.getStatus());
  ipcMain.handle('collector:latest', () => collector?.getLatestMetrics());
  ipcMain.handle('collector:restart', () => {
    collector?.restart();
  });
  ipcMain.handle('collector:reset-totals', () => {
    collector?.resetTrafficTotals();
  });
  ipcMain.handle('window:open-settings', () => {
    openSettingsWindow();
  });
  ipcMain.handle('window:minimize-settings', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.minimize();
    }
  });
  ipcMain.handle('window:close-settings', () => {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.close();
    }
  });
  ipcMain.handle('window:reset-position', () => {
    resetWidgetPosition();
  });
  ipcMain.handle('config:open-folder', async () => {
    const file = getConfigPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await shell.openPath(path.dirname(file));
  });
  ipcMain.handle('config:path', () => getConfigPath());
  ipcMain.handle('app:quit', () => {
    isQuitting = true;
    app.quit();
  });

  ipcMain.on('widget:resize', (_event, size: { width: number; height: number }) => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    const width = Math.max(120, Math.min(1600, Math.ceil(size.width)));
    const height = Math.max(32, Math.min(1400, Math.ceil(size.height)));
    const bounds = widgetWindow.getBounds();
    if (Math.abs(bounds.width - width) >= 2 || Math.abs(bounds.height - height) >= 2) {
      widgetWindow.setBounds(
        { x: bounds.x, y: bounds.y, width, height },
        false,
      );
    }
  });

  ipcMain.on('widget:drag-start', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    const [x, y] = win.getPosition();
    dragOrigins.set(win, { x, y });
  });

  ipcMain.on('widget:drag-move', (event, delta: { dx: number; dy: number }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    const origin = dragOrigins.get(win);
    if (!origin) return;
    const nextX = Math.round(origin.x + delta.dx);
    const nextY = Math.round(origin.y + delta.dy);
    win.setPosition(nextX, nextY, false);
  });

  ipcMain.on('widget:drag-end', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) return;
    dragOrigins.delete(win);
    if (win !== widgetWindow) return;
    const [x, y] = win.getPosition();
    config = saveConfig({ ...config, windowPosition: { x, y } });
  });
}

app.on('second-instance', () => {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    if (!widgetWindow.isVisible()) widgetWindow.show();
    widgetWindow.focus();
  }
});

const logicalCpuCount = Math.max(1, os.cpus().length || 1);

function getElectronSelfUsage(): AppSelfUsage {
  let totalKb = 0;
  let totalRawCpu = 0;
  for (const metric of app.getAppMetrics()) {
    totalKb += metric.memory?.workingSetSize ?? 0;
    const cpuVal = metric.cpu?.percentCPUUsage ?? 0;
    if (Number.isFinite(cpuVal) && cpuVal > 0) {
      totalRawCpu += cpuVal;
    }
  }
  return {
    bytes: totalKb * 1024,
    cpuPercent: Math.min(100, Math.max(0, totalRawCpu / logicalCpuCount)),
  };
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  nativeTheme.themeSource = config.theme;
  registerIpcHandlers();

  collector = new CollectorManager(
    config,
    (snapshot: MetricsSnapshot) => broadcast('metrics:update', snapshot),
    (status: CollectorStatus) => broadcast('collector:status-changed', status),
    getElectronSelfUsage,
  );
  collector.start();

  // Slight delay on Linux helps transparent visual initialization on compositors
  if (process.platform === 'linux') {
    setTimeout(() => {
      createWidgetWindow();
      createTray();
    }, 150);
  } else {
    createWidgetWindow();
    createTray();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (savePositionTimer) clearTimeout(savePositionTimer);
  collector?.stop();
});

app.on('window-all-closed', () => {
  if (isQuitting) {
    app.quit();
  }
});
