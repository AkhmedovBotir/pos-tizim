const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  printSilent: (payload) => ipcRenderer.invoke('print:silent', payload),
  listPrinters: () => ipcRenderer.invoke('devices:listPrinters'),
  listUsbDevices: () => ipcRenderer.invoke('devices:listUsb'),
  ensurePrintService: () => ipcRenderer.invoke('print:ensureService'),
})
