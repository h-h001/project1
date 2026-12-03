const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('musicApp', {
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  audioUrl: filePath => ipcRenderer.invoke('audio-url', filePath)
});
