const { app, BrowserWindow, ipcMain, dialog, protocol } = require('electron');
const fs = require('fs');
const path = require('path');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function registerAppProtocol() {
  const distRoot = path.resolve(__dirname, '..', 'dist');
  protocol.handle('app', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      let reqPath = decodeURIComponent(reqUrl.pathname || '/');
      if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

      let filePath = path.resolve(distRoot, '.' + reqPath);
      if (filePath !== distRoot && !filePath.startsWith(distRoot + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }

      let stat = null;
      try {
        stat = await fs.promises.stat(filePath);
      } catch {
        stat = null;
      }

      if (!stat || stat.isDirectory()) {
        if (!path.extname(reqPath)) {
          filePath = path.join(distRoot, 'index.html');
          try {
            stat = await fs.promises.stat(filePath);
          } catch {
            return new Response('Not Found', { status: 404 });
          }
        } else {
          return new Response('Not Found', { status: 404 });
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const headers = {
        'Content-Type': contentType,
        'Content-Length': String(stat.size),
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      };

      if (request.method === 'HEAD') {
        return new Response(null, { status: 200, headers });
      }

      const data = await fs.promises.readFile(filePath);
      return new Response(data, { status: 200, headers });
    } catch (err) {
      return new Response(err && err.message ? err.message : 'Internal Error', { status: 500 });
    }
  });
}

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icons', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'CAD MASTER',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#1b1e24',
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadURL('app://cadmaster/index.html');
  }
}

ipcMain.on('window-control', (_event, action) => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
  if (action === 'close') mainWindow.close();
});

ipcMain.handle('dialog:open-file', async () => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select CAD File',
    properties: ['openFile'],
    filters: [
      { name: 'All CAD Drawings', extensions: ['dwg', 'cmd', 'dxf', 'dwt', 'dws', 'xml', 'geojson', 'cadmaster', 'json', 'svg', 'pdf'] },
      { name: 'DWG Drawing (*.dwg)', extensions: ['dwg'] },
      { name: 'CAD MASTER Native (*.cmd)', extensions: ['cmd'] },
      { name: 'DXF Exchange (*.dxf)', extensions: ['dxf'] },
      { name: 'LandXML / GeoJSON (*.xml; *.geojson)', extensions: ['xml', 'geojson'] },
      { name: 'Template / Standards (*.dwt; *.dws)', extensions: ['dwt', 'dws'] },
      { name: 'Vector PDF (*.pdf)', extensions: ['pdf'] },
      { name: 'Project JSON (*.cadmaster; *.json)', extensions: ['cadmaster', 'json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }
  const filePath = result.filePaths[0];
  const buf = await fs.promises.readFile(filePath);
  return {
    canceled: false,
    filePath,
    fileName: path.basename(filePath),
    bytes: new Uint8Array(buf),
  };
});

ipcMain.handle('dialog:save-file', async (_event, opts) => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Drawing As',
    defaultPath: opts && typeof opts.defaultPath === 'string' ? opts.defaultPath : undefined,
    filters: opts && Array.isArray(opts.filters) ? opts.filters : undefined,
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }
  return {
    canceled: false,
    filePath: result.filePath,
    fileName: path.basename(result.filePath),
  };
});

ipcMain.handle('fs:write-file', async (_event, payload) => {
  try {
    if (!payload || typeof payload.filePath !== 'string' || !payload.filePath.trim()) {
      return { ok: false, error: 'Missing target file path.' };
    }
    if (typeof payload.data === 'string') {
      await fs.promises.writeFile(payload.filePath, payload.data, 'utf8');
    } else if (payload.data) {
      await fs.promises.writeFile(payload.filePath, Buffer.from(payload.data));
    } else {
      return { ok: false, error: 'No file data provided.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Unable to write file to disk.' };
  }
});

app.whenReady().then(() => {
  if (process.env.NODE_ENV !== 'development') {
    registerAppProtocol();
  }
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
