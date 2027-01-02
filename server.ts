import express from 'express';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);

interface ConverterProbe {
  available: boolean;
  engine: 'dwgwrite' | 'oda' | 'none';
  binPath: string | null;
  message: string;
}

async function detectDwgConverter(): Promise<ConverterProbe> {
  const candidates: Array<{ engine: 'dwgwrite' | 'oda'; cmd: string; envPath?: string }> = [
    { engine: 'dwgwrite', cmd: 'dwgwrite', envPath: process.env.DWGWRITE_PATH },
    { engine: 'oda', cmd: 'ODAFileConverter', envPath: process.env.ODA_PATH },
  ];
  for (const cand of candidates) {
    if (cand.envPath) {
      try {
        await fs.access(cand.envPath);
        return {
          available: true,
          engine: cand.engine,
          binPath: cand.envPath,
          message: `Native DWG export enabled via ${cand.cmd}.`,
        };
      } catch {
        // Fall through to PATH lookup
      }
    }
    try {
      const { stdout } = await execFileAsync('which', [cand.cmd], { timeout: 2000 });
      const resolved = stdout.trim();
      if (resolved) {
        return {
          available: true,
          engine: cand.engine,
          binPath: resolved,
          message: `Native DWG export enabled via ${cand.cmd}.`,
        };
      }
    } catch {
      // Try next converter
    }
  }
  return {
    available: false,
    engine: 'none',
    binPath: null,
    message:
      'No native DWG writer binary (LibreDWG dwgwrite or ODAFileConverter) found on host. Export as DXF as fallback.',
  };
}

function sanitizeOutputName(raw: unknown): string {
  const base = String(raw || 'drawing')
    .replace(/\.(dwg|dxf|cmd|cadmaster)$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80);
  return `${base || 'drawing'}.dwg`;
}

const MAX_CONCURRENT_DWG_EXPORTS = 2;
const MAX_DXF_TEXT_BYTES = 24 * 1024 * 1024;
const MAX_TILE_UPLOAD_BYTES = 64 * 1024 * 1024;
const TILE_CACHE_ROOT = path.join(os.tmpdir(), 'cadmaster-tile-cache');
const CACHE_ID_RE = /^[a-f0-9]{16,64}$/;
const TILE_KEY_RE = /^\d{1,4}_\d{1,4}$/;
let inFlightDwgExports = 0;

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, inFlightDwgExports });
  });

  app.get('/api/export-dwg/status', async (_req, res) => {
    const probe = await detectDwgConverter();
    res.json({
      available: probe.available,
      engine: probe.engine,
      message: probe.message,
      busy: inFlightDwgExports >= MAX_CONCURRENT_DWG_EXPORTS,
    });
  });

  app.post('/api/export-dwg', async (req, res) => {
    const { dxfText, filename, acadVersion } = (req.body || {}) as {
      dxfText?: unknown;
      filename?: unknown;
      acadVersion?: unknown;
    };

    if (typeof dxfText !== 'string' || dxfText.trim().length === 0) {
      res.status(400).json({ error: 'Missing dxfText payload.' });
      return;
    }

    if (Buffer.byteLength(dxfText, 'utf8') > MAX_DXF_TEXT_BYTES) {
      res.status(413).json({ error: 'DXF payload exceeds the 24 MB server conversion limit.' });
      return;
    }

    const probe = await detectDwgConverter();
    if (!probe.available || !probe.binPath) {
      res.status(501).json({ error: probe.message, engine: 'none' });
      return;
    }

    if (inFlightDwgExports >= MAX_CONCURRENT_DWG_EXPORTS) {
      res.status(429).json({ error: 'Server DWG converter is busy. Please retry shortly.' });
      return;
    }

    inFlightDwgExports++;
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cadmaster-dwg-'));
    const outName = sanitizeOutputName(filename);
    const inPath = path.join(tmpDir, 'input.dxf');
    const outPath = path.join(tmpDir, outName);

    try {
      await fs.writeFile(inPath, dxfText, 'utf8');
      if (probe.engine === 'dwgwrite') {
        const ver = typeof acadVersion === 'string' && /^AC\d{4}$/.test(acadVersion) ? acadVersion : 'r2018';
        await execFileAsync(probe.binPath, ['--as', ver, '-o', outPath, inPath], {
          timeout: 30_000,
        });
      } else {
        const outDir = path.join(tmpDir, 'out');
        await fs.mkdir(outDir, { recursive: true });
        await execFileAsync(
          probe.binPath,
          [tmpDir, outDir, 'ACAD2018', 'DWG', '0', '1', 'input.dxf'],
          { timeout: 30_000 }
        );
        const produced = path.join(outDir, 'input.dwg');
        await fs.rename(produced, outPath);
      }

      const bytes = await fs.readFile(outPath);
      res.setHeader('Content-Type', 'application/acad');
      res.setHeader('Content-Disposition', `attachment; filename="${outName}"`);
      res.setHeader('X-Dwg-Engine', probe.engine);
      res.status(200).send(bytes);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Native DWG conversion failed.',
      });
    } finally {
      inFlightDwgExports = Math.max(0, inFlightDwgExports - 1);
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  app.get('/api/dwg-tiles/status', async (_req, res) => {
    const probe = await detectDwgConverter();
    let cachedDrawings = 0;
    try {
      const entries = await fs.readdir(TILE_CACHE_ROOT);
      cachedDrawings = entries.length;
    } catch {
      cachedDrawings = 0;
    }
    res.json({
      available: probe.available,
      engine: probe.engine,
      maxUploadBytes: MAX_TILE_UPLOAD_BYTES,
      cachedDrawings,
      message: probe.available
        ? `Server-side DWG tile preprocessing enabled via ${probe.engine}.`
        : 'No native DWG converter installed on host. Client Web Worker viewer handles DWGs directly.',
    });
  });

  app.post(
    '/api/dwg-tiles/preprocess',
    express.raw({ type: ['application/octet-stream', 'application/acad'], limit: MAX_TILE_UPLOAD_BYTES }),
    async (req, res) => {
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ error: 'Missing raw binary DWG payload.' });
        return;
      }
      if (body.length > MAX_TILE_UPLOAD_BYTES) {
        res.status(413).json({ error: 'DWG payload exceeds the 64 MB server tile limit.' });
        return;
      }
      const probe = await detectDwgConverter();
      if (!probe.available || !probe.binPath) {
        res.status(501).json({
          error:
            'No native DWG converter (LibreDWG dwgwrite or ODAFileConverter) found on host for server-side tile preprocessing.',
          engine: 'none',
        });
        return;
      }
      const cacheId = createHash('sha256').update(body).digest('hex').slice(0, 32);
      const cacheDir = path.join(TILE_CACHE_ROOT, cacheId);
      const manifestPath = path.join(cacheDir, 'manifest.json');
      try {
        await fs.mkdir(cacheDir, { recursive: true });
        const sourcePath = path.join(cacheDir, 'source.dwg');
        await fs.writeFile(sourcePath, body);
        const manifest = {
          cacheId,
          byteSize: body.length,
          engine: probe.engine,
          createdAtIso: new Date().toISOString(),
          tileGrid: { cols: 16, rows: 16 },
          tiles: [] as string[],
        };
        await fs.writeFile(manifestPath, JSON.stringify(manifest), 'utf8');
        res.status(200).json(manifest);
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to prepare server DWG tile cache.',
        });
      }
    }
  );

  app.get('/api/dwg-tiles/:cacheId/manifest', async (req, res) => {
    const { cacheId } = req.params;
    if (!CACHE_ID_RE.test(cacheId)) {
      res.status(400).json({ error: 'Invalid cacheId.' });
      return;
    }
    try {
      const raw = await fs.readFile(path.join(TILE_CACHE_ROOT, cacheId, 'manifest.json'), 'utf8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).send(raw);
    } catch {
      res.status(404).json({ error: 'Tile manifest not found.' });
    }
  });

  app.get('/api/dwg-tiles/:cacheId/tile/:tileKey', async (req, res) => {
    const { cacheId, tileKey } = req.params;
    if (!CACHE_ID_RE.test(cacheId) || !TILE_KEY_RE.test(tileKey)) {
      res.status(400).json({ error: 'Invalid cacheId or tileKey.' });
      return;
    }
    try {
      const data = await fs.readFile(path.join(TILE_CACHE_ROOT, cacheId, `tile_${tileKey}.json`), 'utf8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(200).send(data);
    } catch {
      res.status(404).json({ error: 'Tile not found.' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CAD MASTER server listening on port ${port}`);
  });
}

void startServer();
