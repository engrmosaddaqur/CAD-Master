const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  windowControl: (action) => ipcRenderer.send('window-control', action),
  confirmClose: () => ipcRenderer.send('app:confirm-close'),
  onRequestClose: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('app:request-close', handler);
    return () => ipcRenderer.removeListener('app:request-close', handler);
  },
  openPanelWindow: (opts) => ipcRenderer.invoke('window:open-panel', opts),
  listDisplays: () => ipcRenderer.invoke('display:list'),
  platform: process.platform,
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),
  saveFileDialog: (opts) => ipcRenderer.invoke('dialog:save-file', opts),
  writeFile: (payload) => ipcRenderer.invoke('fs:write-file', payload),
  consumePendingOpenFile: () => ipcRenderer.invoke('app:consume-pending-open-file'),
  onOpenFilePath: (cb) => {
    const handler = (_event, payload) => cb(payload);
    ipcRenderer.on('app:open-file-path', handler);
    return () => ipcRenderer.removeListener('app:open-file-path', handler);
  },
});
