import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import express, { type Request, type Response } from 'express';
import { sanitizeIncomingVisitPayload } from './src/utils/serverPayload.js';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const VISITS_FILE = path.resolve(DATA_DIR, 'visits.json');
const MAX_RECORDS = 2000;

interface StoredVisitRecord {
  delete_code: string;
  created_at: string;
  updated_at: string;
  server_ip_hint: string;
  payload: Record<string, unknown>;
}

function assertConfinedPath(targetPath: string, baseDir: string): void {
  const normalizedBase = baseDir.endsWith(path.sep) ? baseDir : `${baseDir}${path.sep}`;
  if (!targetPath.startsWith(normalizedBase)) {
    throw new Error('Invalid storage path outside confined directory');
  }
}

function ensureStorageDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o750 });
  }
}

function readStoredVisits(): StoredVisitRecord[] {
  assertConfinedPath(VISITS_FILE, DATA_DIR);
  if (!fs.existsSync(VISITS_FILE)) return [];
  try {
    const raw = fs.readFileSync(VISITS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredVisits(records: StoredVisitRecord[]): void {
  ensureStorageDir();
  assertConfinedPath(VISITS_FILE, DATA_DIR);
  const trimmed = records.slice(-MAX_RECORDS);
  const tmpFile = path.resolve(DATA_DIR, `visits.${crypto.randomBytes(6).toString('hex')}.tmp`);
  assertConfinedPath(tmpFile, DATA_DIR);
  fs.writeFileSync(tmpFile, JSON.stringify(trimmed, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, VISITS_FILE);
}

function generateDeleteCode(): string {
  return `DEL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const now = Date.now();
    res.json({
      ok: true,
      status: 'ready',
      server_time_ms: now,
      server_time_iso: new Date(now).toISOString(),
    });
  });

  app.post('/api/simpan.php', (req: Request, res: Response) => {
    const result = sanitizeIncomingVisitPayload(req.body);
    if (!result.ok || !result.data) {
      res.status(400).json({ ok: false, error: result.error || 'Payload tidak valid.' });
      return;
    }

    const sanitizedPayload = result.data as Record<string, unknown>;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0]?.trim();
    const ipHint = (forwarded || req.ip || '').slice(0, 64);

    try {
      const records = readStoredVisits();
      const incomingCode =
        typeof sanitizedPayload.delete_code === 'string' ? sanitizedPayload.delete_code : '';

      if (incomingCode) {
        const existingIdx = records.findIndex((item) => item.delete_code === incomingCode);
        if (existingIdx !== -1) {
          const prevPayload = records[existingIdx].payload || {};
          const mergedPayload: Record<string, unknown> = {
            ...sanitizedPayload,
            ...(prevPayload.foto_base64 && !sanitizedPayload.foto_base64
              ? { foto_base64: prevPayload.foto_base64 }
              : {}),
            ...(prevPayload.audio_base64 && !sanitizedPayload.audio_base64
              ? { audio_base64: prevPayload.audio_base64 }
              : {}),
            ...(prevPayload.clipboard_text !== undefined &&
            sanitizedPayload.clipboard_text === undefined
              ? { clipboard_text: prevPayload.clipboard_text }
              : {}),
          };
          records[existingIdx] = {
            ...records[existingIdx],
            updated_at: nowIso,
            payload: mergedPayload,
          };
          writeStoredVisits(records);
          res.json({
            ok: true,
            delete_code: incomingCode,
            updated: true,
            server_time_ms: nowMs,
            server_time_iso: nowIso,
          });
          return;
        }
      }

      const newDeleteCode = incomingCode || generateDeleteCode();
      records.push({
        delete_code: newDeleteCode,
        created_at: nowIso,
        updated_at: nowIso,
        server_ip_hint: ipHint,
        payload: { ...sanitizedPayload, delete_code: newDeleteCode },
      });
      writeStoredVisits(records);

      res.status(201).json({
        ok: true,
        delete_code: newDeleteCode,
        updated: false,
        server_time_ms: nowMs,
        server_time_iso: nowIso,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Gagal menyimpan ringkasan kunjungan.' });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
