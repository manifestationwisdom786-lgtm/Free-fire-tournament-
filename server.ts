import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FLUTTER_ROOT = path.resolve(__dirname, 'flutter_app');

interface FlutterFileEntry {
  path: string;
  size: number;
  isBinary: boolean;
  content?: string;
}

const BINARY_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.keystore', '.jks']);

// Server-side Admin Passcode State (in-memory scrypt hash fallback when env secret isn't configured yet)
const SESSION_KEY = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
let claimedPasscodeSalt: string | null = null;
let claimedPasscodeHash: Buffer | null = null;

function hashWithScrypt(password: string, salt: string): Buffer {
  return crypto.scryptSync(password, salt, 64);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signAdminToken(): string {
  const payload = JSON.stringify({
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  if (!timingSafeStringMatch(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function getConfiguredPasscode(): string {
  return (process.env.ADMIN_PANEL_PASSWORD || '').trim();
}

function collectFlutterFiles(dirPath: string, baseDir: string): FlutterFileEntry[] {
  const entries: FlutterFileEntry[] = [];
  if (!fs.existsSync(dirPath)) return entries;

  const items = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const item of items) {
    if (item.name === 'node_modules' || item.name === 'build' || item.name === '.dart_tool') {
      continue;
    }
    const fullPath = path.resolve(dirPath, item.name);
    if (!fullPath.startsWith(baseDir + path.sep)) {
      continue;
    }
    if (item.isDirectory()) {
      entries.push(...collectFlutterFiles(fullPath, baseDir));
    } else if (item.isFile()) {
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      const ext = path.extname(item.name).toLowerCase();
      const isBinary = BINARY_EXTENSIONS.has(ext);
      const stat = fs.statSync(fullPath);
      entries.push({
        path: relPath,
        size: stat.size,
        isBinary,
        content: isBinary ? undefined : fs.readFileSync(fullPath, 'utf8'),
      });
    }
  }
  return entries.sort((a, b) => a.path.localeCompare(b.path));
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '6mb' }));

  const UPLOADS_DIR = path.resolve(__dirname, 'uploads_proofs');
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  app.post('/api/upload-proof', (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Upload PNG, JPG, or WEBP.' });
        return;
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'Screenshot exceeds 4MB limit.' });
        return;
      }
      const fileName = `proof_${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, fileName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      res.json({ url: `/api/proofs/${fileName}` });
    } catch {
      res.status(500).json({ error: 'Failed to store screenshot.' });
    }
  });

  app.get('/api/proofs/:fileName', (req, res) => {
    const fileName = req.params.fileName || '';
    if (!/^[a-zA-Z0-9_\-]+\.(png|jpg|webp)$/.test(fileName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, fileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Proof not found.' });
      return;
    }
    res.sendFile(targetPath);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Admin Passcode Authentication API (server-side verification only)
  app.get('/api/admin/status', (_req, res) => {
    const envConfigured = getConfiguredPasscode().length > 0;
    const claimed = claimedPasscodeHash !== null;
    res.json({
      configured: envConfigured || claimed,
      mode: envConfigured ? 'env' : claimed ? 'claimed' : 'unclaimed',
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPass = getConfiguredPasscode();
    if (envPass.length > 0 || claimedPasscodeHash !== null) {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    claimedPasscodeSalt = salt;
    claimedPasscodeHash = hashWithScrypt(password, salt);
    res.json({ token: signAdminToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    const envPass = getConfiguredPasscode();
    if (envPass.length > 0) {
      if (!timingSafeStringMatch(password, envPass)) {
        res.status(401).json({ error: 'Invalid admin password.' });
        return;
      }
      res.json({ token: signAdminToken() });
      return;
    }

    if (claimedPasscodeHash && claimedPasscodeSalt) {
      const candidate = hashWithScrypt(password, claimedPasscodeSalt);
      if (!crypto.timingSafeEqual(candidate, claimedPasscodeHash)) {
        res.status(401).json({ error: 'Invalid admin password.' });
        return;
      }
      res.json({ token: signAdminToken() });
      return;
    }

    res.status(412).json({ error: 'Admin password has not been claimed yet.' });
  });

  app.get('/api/admin/verify', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token || !verifyAdminToken(token)) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true });
  });

  app.get('/api/flutter-files', (_req, res) => {
    try {
      const files = collectFlutterFiles(FLUTTER_ROOT, FLUTTER_ROOT);
      res.json({ root: 'ff_tournament_pro', files });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to list Flutter source files',
      });
    }
  });

  app.get('/api/download-flutter-zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const files = collectFlutterFiles(FLUTTER_ROOT, FLUTTER_ROOT);
      for (const file of files) {
        const resolved = path.resolve(FLUTTER_ROOT, file.path);
        if (!resolved.startsWith(FLUTTER_ROOT + path.sep)) continue;
        const buffer = fs.readFileSync(resolved);
        zip.file(`ff_tournament_pro/${file.path}`, buffer);
      }
      const archiveBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="ff-tournament-pro-flutter.zip"');
      res.send(archiveBuffer);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to bundle Flutter archive',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FF Tournament Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
