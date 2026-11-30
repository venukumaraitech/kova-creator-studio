const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kova', {
  platform: process.platform,
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  secretsStatus: () => ipcRenderer.invoke('secrets:status'),
  setSecrets: (patch) => ipcRenderer.invoke('secrets:set', patch),
  chat: (req) => ipcRenderer.invoke('ai:chat', req),
  cancel: (id) => ipcRenderer.invoke('ai:cancel', id),
  testAI: (cfg) => ipcRenderer.invoke('ai:test', cfg),
  onChunk: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('ai:chunk', f); return () => ipcRenderer.off('ai:chunk', f); },
  gather: (req) => ipcRenderer.invoke('research:gather', req),
  onResearchProgress: (cb) => { const f = (_e, d) => cb(d); ipcRenderer.on('research:progress', f); return () => ipcRenderer.off('research:progress', f); },
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  notify: (n) => ipcRenderer.invoke('notify', n),
  exportFile: (o) => ipcRenderer.invoke('file:export', o),
  backupAll: (c) => ipcRenderer.invoke('file:backup-all', c),
  importFile: () => ipcRenderer.invoke('file:import'),
  info: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
});
