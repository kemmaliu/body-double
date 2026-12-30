// The bridge between main.js and the pages. Exposes only what the pages need.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bodyDouble', {
  onMode: (fn) => ipcRenderer.on('mode', (_e, mode) => fn(mode)),
  onTimer: (fn) => ipcRenderer.on('timer', (_e, t) => fn(t)),
  nextMode: () => ipcRenderer.send('next-mode'),
  getStats: () => ipcRenderer.invoke('get-stats')
});
