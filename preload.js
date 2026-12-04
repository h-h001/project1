const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('musicApp', {
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  importBili: () => ipcRenderer.invoke('import-bili'),
  audioUrl: filePath => ipcRenderer.invoke('audio-url', filePath)
});
