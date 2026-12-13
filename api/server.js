import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { handleAgoraToken } from '../server/agora-token-handler.js';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, rm } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uploadDir = process.env.VERCEL ? path.join('/tmp', 'lol-uploads', 'animations') : path.join(root, 'public', 'uploads', 'animations');
await mkdir(uploadDir, { recursive: true });
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use('/uploads/animations', express.static(uploadDir, { fallthrough: false, maxAge: '1h', setHeaders(res) { res.setHeader('X-Content-Type-Options', 'nosniff'); } }));

const extensions = new Set(['.svga', '.json', '.lottie', '.png', '.webp', '.gif', '.mp4']);
const mimeTypes = new Set(['application/json', 'application/octet-stream', 'application/zip', 'application/x-zip-compressed', 'image/png', 'image/webp', 'image/gif', 'video/mp4', '']);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!extensions.has(ext)) return cb(new Error('Unsupported animation asset type.'));
    if (!mimeTypes.has(file.mimetype.toLowerCase())) return cb(new Error('Unexpected file content type.'));
    cb(null, true);
  },
});

function requireStaff(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(503).json({ error: 'Upload authentication is not configured. Set JWT_SECRET on the API server.' });
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Staff bearer token required.' });
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (!['MAIN_ADMIN', 'OFFICIAL'].includes(claims.role) || claims.isActive === false) return res.status(403).json({ error: 'Only active Main Admin or Official staff may upload assets.' });
    req.staff = { id: claims.sub, role: claims.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired staff token.' });
  }
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'lol-api' }));
app.post('/api/v1/agora/token', (req, res) => handleAgoraToken(req, res));
app.options('/api/v1/agora/token', (req, res) => handleAgoraToken(req, res));
app.post('/api/admin/upload-animation', requireStaff, (req, res) => {
  upload.single('file')(req, res, async error => {
    if (error) return res.status(error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message });
    if (!req.file) return res.status(400).json({ error: 'Choose an animation or image file first.' });
    const ext = path.extname(req.file.originalname).toLowerCase();
    try {
      if (ext === '.json') {
        const raw = await readFile(req.file.path, 'utf8');
        const data = JSON.parse(raw);
        if (!data || typeof data !== 'object' || !Array.isArray(data.layers) || typeof data.fr !== 'number') throw new Error('The JSON file is not a valid Lottie animation.');
      }
      const detectedType = ext === '.svga' ? 'SVGA' : ['.json', '.lottie'].includes(ext) ? 'LOTTIE' : ext === '.gif' ? 'GIF' : ext === '.mp4' ? 'VIDEO' : 'IMAGE';
      return res.status(201).json({ url: `/uploads/animations/${req.file.filename}`, animationType: detectedType === 'IMAGE' ? 'AUTO' : detectedType, detectedType, originalName: req.file.originalname, size: req.file.size, uploadedBy: req.staff.role });
    } catch (validationError) {
      await rm(req.file.path, { force: true });
      return res.status(400).json({ error: validationError instanceof SyntaxError ? 'Invalid JSON file.' : validationError.message });
    }
  });
});

app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  res.status(error.status || 500).json({ error: error.message || 'Upload service error.' });
});
const port = Number(process.env.API_PORT || 3001);
if (process.env.VERCEL !== '1' && path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  app.listen(port, '0.0.0.0', () => console.log(`Lol API listening on 0.0.0.0:${port}`));
}
export default app;
