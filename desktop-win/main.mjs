import { app, BrowserWindow, Menu, shell, dialog, ipcMain } from 'electron';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import updaterPkg from 'electron-updater';

const { autoUpdater } = updaterPkg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isPackaged = app.isPackaged;
const lexciteRoot = isPackaged
  ? path.join(process.resourcesPath, 'lexcite')
  : path.resolve(__dirname, '..');

let mainWindow = null;
let serverHandle = null;

function runWindowsWordInstaller() {
  const scriptPath = path.join(lexciteRoot, 'scripts', 'install-word-win.ps1');
  spawn('cmd.exe', [
    '/c', 'start', '"LexCite — Microsoft Word Setup"',
    'powershell.exe', '-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath
  ], {
    detached: true,
    stdio: 'ignore'
  }).unref();
}

function setupAutoUpdater() {
  if (!isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox(mainWindow || undefined, {
      type: 'info',
      title: 'LexCite Update Ready',
      message: `LexCite v${info.version} has been downloaded.`,
      detail: 'Restart LexCite now to install the update. Your local citation library will not be touched.',
      buttons: ['Restart & Update', 'Later'],
      defaultId: 0
    }).then(({ response }) => {
      if (response === 0) autoUpdater.quitAndInstall();
    });
  });

  autoUpdater.on('error', () => {
    // Offline or no published release yet — stay silent
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {});
  }, 4000);
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Source',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow?.webContents.executeJavaScript('window.__lexciteNative?.newSource?.()')
        },
        {
          label: 'Quick Paste (Magic Wand)',
          accelerator: 'CmdOrCtrl+K',
          click: () => mainWindow?.webContents.executeJavaScript('window.__lexciteNative?.toggleMagic?.()')
        },
        { type: 'separator' },
        {
          label: 'Install Microsoft Word Add-in…',
          click: () => runWindowsWordInstaller()
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About LexCite (by trotterau)',
          click: () => mainWindow?.webContents.executeJavaScript('window.__lexciteNative?.openAbout?.(false)')
        },
        {
          label: 'Check for Updates…',
          click: () => {
            if (isPackaged) autoUpdater.checkForUpdates().catch(() => {});
            mainWindow?.webContents.executeJavaScript('window.__lexciteNative?.openAbout?.(true)');
          }
        },
        { type: 'separator' },
        {
          label: 'Report a Bug on GitHub…',
          click: () => shell.openExternal('https://github.com/trotterau/LexCite/issues/new')
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow(httpPort) {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 620,
    title: 'LexCite',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#f5f6f8',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1') || url.startsWith('https://localhost')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${httpPort}/`);
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.on('lexcite:check-updates', () => {
  if (isPackaged) autoUpdater.checkForUpdates().catch(() => {});
});
ipcMain.on('lexcite:install-word', () => {
  runWindowsWordInstaller();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const serverModuleUrl = pathToFileURL(path.join(lexciteRoot, 'server', 'server.mjs')).href;
      const { startServer } = await import(serverModuleUrl);
      serverHandle = await startServer();
      buildMenu();
      await createWindow(serverHandle.httpPort);
      setupAutoUpdater();
    } catch (err) {
      dialog.showErrorBox('LexCite Failed to Start', String(err?.stack || err));
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    try {
      serverHandle?.httpServer?.close();
      serverHandle?.httpsServer?.close();
      serverHandle?.db?.close();
    } catch { /* ignore */ }
    app.quit();
  });
}
