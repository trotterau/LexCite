const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lexciteDesktop', {
  platform: process.platform,
  checkForUpdates: () => ipcRenderer.send('lexcite:check-updates'),
  installWord: () => ipcRenderer.send('lexcite:install-word')
});
