const { app, BrowserWindow, ipcMain, dialog, protocol, screen } = require('electron');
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
let allowWindowClose = false;
let pendingOpenFilePath = null;
const detachedPanels = new Map();
const SUPPORTED_OPEN_EXTS = new Set(['.dwg', '.dxf', '.cmd', '.cadmaster', '.json', '.dwt', '.dws', '.xml', '.geojson', '.svg', '.pdf']);

function extractSupportedFileArg(argv) {
  if (!Array.isArray(argv)) return null;
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg || typeof arg !== 'string' || arg.startsWith('-')) continue;
    const ext = path.extname(arg).toLowerCase();
    if (SUPPORTED_OPEN_EXTS.has(ext) && fs.existsSync(arg)) {
      return path.resolve(arg);
    }
  }
  return null;
}

async function dispatchOpenFile(filePath) {
  if (!filePath || !mainWindow || mainWindow.isDestroyed()) {
    pendingOpenFilePath = filePath;
    return;
  }
  try {
    const buf = await fs.promises.readFile(filePath);
    mainWindow.webContents.send('app:open-file-path', {
      filePath,
      fileName: path.basename(filePath),
      bytes: new Uint8Array(buf),
    });
  } catch {
    // Ignore unreadable launch paths
  }
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'cadmaster-window-state.json');
}

function loadClampedWindowBounds() {
  const defaults = { width: 1440, height: 900, x: undefined, y: undefined, isMaximized: false };
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return defaults;
    const width = typeof saved.width === 'number' && saved.width >= 1024 ? Math.round(saved.width) : 1440;
    const height = typeof saved.height === 'number' && saved.height >= 680 ? Math.round(saved.height) : 900;
    let x = typeof saved.x === 'number' ? Math.round(saved.x) : undefined;
    let y = typeof saved.y === 'number' ? Math.round(saved.y) : undefined;

    if (x !== undefined && y !== undefined) {
      const displays = screen.getAllDisplays();
      const visibleOnAny = displays.some((d) => {
        const wa = d.workArea;
        return x + 120 > wa.x && x < wa.x + wa.width - 120 && y + 60 > wa.y && y < wa.y + wa.height - 60;
      });
      if (!visibleOnAny) {
        x = undefined;
        y = undefined;
      }
    }
    return { width, height, x, y, isMaximized: Boolean(saved.isMaximized) };
  } catch {
    return defaults;
  }
}

function saveWindowBounds(win) {
  try {
    if (!win || win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({ ...bounds, isMaximized }),
      'utf8'
    );
  } catch {
    // ignore disk errors
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icons', 'icon.png');
  const bounds = loadClampedWindowBounds();
  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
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

  if (bounds.isMaximized) mainWindow.maximize();

  mainWindow.on('resize', () => saveWindowBounds(mainWindow));
  mainWindow.on('move', () => saveWindowBounds(mainWindow));
  mainWindow.on('close', (event) => {
    saveWindowBounds(mainWindow);
    if (!allowWindowClose && mainWindow && !mainWindow.isDestroyed()) {
      event.preventDefault();
      mainWindow.webContents.send('app:request-close');
    }
  });
  mainWindow.on('closed', () => {
    for (const win of detachedPanels.values()) {
      if (!win.isDestroyed()) win.close();
    }
    detachedPanels.clear();
    mainWindow = null;
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadURL('app://cadmaster/index.html');
  }
}

ipcMain.on('app:confirm-close', () => {
  allowWindowClose = true;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});

ipcMain.on('window-control', (_event, action) => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
  if (action === 'close') mainWindow.close();
});

ipcMain.handle('window:open-panel', async (_event, opts) => {
  const panelId = opts && typeof opts.panelId === 'string' ? opts.panelId : '';
  if (!panelId) return { ok: false };
  const existing = detachedPanels.get(panelId);
  if (existing && !existing.isDestroyed()) {
    existing.focus();
    return { ok: true };
  }
  const win = new BrowserWindow({
    width: Math.max(280, Math.min(900, Number(opts.width) || 360)),
    height: Math.max(240, Math.min(900, Number(opts.height) || 520)),
    title: typeof opts.title === 'string' ? `${opts.title} — CAD MASTER` : 'CAD MASTER Panel',
    backgroundColor: '#0a1728',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const baseUrl =
    process.env.NODE_ENV === 'development'
      ? 'http://localhost:3000'
      : 'app://cadmaster/index.html';
  win.loadURL(`${baseUrl}?detachedPanel=${encodeURIComponent(panelId)}`);
  win.on('closed', () => detachedPanels.delete(panelId));
  detachedPanels.set(panelId, win);
  return { ok: true };
});

ipcMain.handle('display:list', async () => {
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    bounds: d.bounds,
    workArea: d.workArea,
    scaleFactor: d.scaleFactor,
  }));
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

ipcMain.handle('app:consume-pending-open-file', async () => {
  const fp = pendingOpenFilePath;
  pendingOpenFilePath = null;
  if (!fp || !fs.existsSync(fp)) return null;
  try {
    const buf = await fs.promises.readFile(fp);
    return {
      filePath: fp,
      fileName: path.basename(fp),
      bytes: new Uint8Array(buf),
    };
  } catch {
    return null;
  }
});

pendingOpenFilePath = extractSupportedFileArg(process.argv);

const singleLock = app.requestSingleInstanceLock();
if (!singleLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const fp = extractSupportedFileArg(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    if (fp) void dispatchOpenFile(fp);
  });

  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    if (app.isReady() && mainWindow) {
      void dispatchOpenFile(filePath);
    } else {
      pendingOpenFilePath = filePath;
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
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
