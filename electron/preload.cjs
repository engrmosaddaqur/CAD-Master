const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  windowControl: (action) => ipcRenderer.send('window-control', action),
  platform: process.platform,
  openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),
  saveFileDialog: (opts) => ipcRenderer.invoke('dialog:save-file', opts),
  writeFile: (payload) => ipcRenderer.invoke('fs:write-file', payload),
});
