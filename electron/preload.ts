import { contextBridge, ipcRenderer } from 'electron';
import type {
  CollectorStatus,
  MetricsSnapshot,
  MonitorAPI,
  MonitorConfig,
} from '../src/shared/types';

const api: MonitorAPI = {
  getConfig: () => ipcRenderer.invoke('config:get'),
  updateConfig: (patch: Partial<MonitorConfig>) => ipcRenderer.invoke('config:update', patch),
  getStatus: () => ipcRenderer.invoke('collector:status'),
  getLatestMetrics: () => ipcRenderer.invoke('collector:latest'),
  restartCollector: () => ipcRenderer.invoke('collector:restart'),
  resetTrafficTotals: () => ipcRenderer.invoke('collector:reset-totals'),
  openSettings: () => ipcRenderer.invoke('window:open-settings'),
  minimizeSettings: () => ipcRenderer.invoke('window:minimize-settings'),
  closeSettings: () => ipcRenderer.invoke('window:close-settings'),
  resetWidgetPosition: () => ipcRenderer.invoke('window:reset-position'),
  openConfigFolder: () => ipcRenderer.invoke('config:open-folder'),
  getConfigPath: () => ipcRenderer.invoke('config:path'),
  resizeWidget: (width: number, height: number) => {
    ipcRenderer.send('widget:resize', { width, height });
  },
  startWidgetDrag: () => {
    ipcRenderer.send('widget:drag-start');
  },
  moveWidgetDrag: (dx: number, dy: number) => {
    ipcRenderer.send('widget:drag-move', { dx, dy });
  },
  endWidgetDrag: () => {
    ipcRenderer.send('widget:drag-end');
  },
  quitApp: () => ipcRenderer.invoke('app:quit'),

  onMetrics: (cb: (data: MetricsSnapshot) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: MetricsSnapshot) => cb(data);
    ipcRenderer.on('metrics:update', listener);
    return () => ipcRenderer.removeListener('metrics:update', listener);
  },
  onConfig: (cb: (cfg: MonitorConfig) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, cfg: MonitorConfig) => cb(cfg);
    ipcRenderer.on('config:changed', listener);
    return () => ipcRenderer.removeListener('config:changed', listener);
  },
  onStatus: (cb: (status: CollectorStatus) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: CollectorStatus) => cb(status);
    ipcRenderer.on('collector:status-changed', listener);
    return () => ipcRenderer.removeListener('collector:status-changed', listener);
  },
};

contextBridge.exposeInMainWorld('monitorAPI', api);
