const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { importCaches } = require('./bili-import');

// Keep the player stable on PCs where Chromium's GPU sandbox is unavailable.
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');

const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg']);

function makeWindow() {
  const win = new BrowserWindow({
    width: 1200, height: 760, minWidth: 940, minHeight: 620,
    backgroundColor: '#101019',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f3edd4', symbolColor: '#183b39', height: 46 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true }
  });
  win.loadFile('index.html');
}

function scanFolder(folder) {
  const tracks = [];
  function walk(directory) {
    let entries = [];
    try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (_) { return; }
    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(fullPath);
      else if (AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        const base = path.basename(entry.name, path.extname(entry.name));
        const split = base.split(' - ');
        tracks.push({ id: fullPath, path: fullPath, url: pathToFileURL(fullPath).href, title: split.length > 1 ? split.slice(1).join(' - ') : base, artist: split.length > 1 ? split[0] : '未知艺术家', album: path.basename(path.dirname(fullPath)) });
      }
    }
  }
  walk(folder);
  return tracks.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
}

app.whenReady().then(() => {
  ipcMain.handle('choose-folder', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    if (result.canceled) return null;
    const folder = result.filePaths[0];
    const imported = importCaches(folder, path.join(app.getPath('userData'), 'bilibili-audio'));
    return { folder, tracks: [...scanFolder(folder), ...imported.tracks], errors: imported.errors, biliCount: imported.tracks.length };
  });
  ipcMain.handle('import-bili', async () => {
    const result = await dialog.showOpenDialog({ title: '选择 B站缓存文件夹', properties: ['openDirectory'] });
    return result.canceled ? null : importCaches(result.filePaths[0], path.join(app.getPath('userData'), 'bilibili-audio'));
  });
  // Let Node build the URL so Chinese names, spaces, and # in file names work.
  ipcMain.handle('audio-url', (_event, filePath) => pathToFileURL(filePath).href);
  makeWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) makeWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
