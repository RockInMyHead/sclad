const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bridgeApi', {
  getStatus: () => ipcRenderer.invoke('bridge:get-status'),
  listPrinters: () => ipcRenderer.invoke('bridge:list-printers'),
  setPrinter: (printer) => ipcRenderer.invoke('bridge:set-printer', printer),
  checkUpdates: () => ipcRenderer.invoke('bridge:check-updates'),
  onStatus: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('bridge-status', handler);
    return () => ipcRenderer.removeListener('bridge-status', handler);
  },
});
