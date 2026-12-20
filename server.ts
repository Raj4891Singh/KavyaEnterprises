import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf8'),
) as FirebaseAppletConfig;

const ALLOWED_FOLDERS = new Set(['products', 'categories', 'cms']);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const PRIMARY_ADMIN_EMAIL = 'raveer.cyber@gmail.com';

async function verifyAdminToken(idToken: string): Promise<{ uid: string; email: string } | null> {
  if (!idToken || !firebaseConfig.apiKey) return null;

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!lookupRes.ok) return null;

  const lookupData = (await lookupRes.json()) as {
    users?: { localId?: string; email?: string; emailVerified?: boolean }[];
  };
  const account = lookupData.users?.[0];
  if (!account?.localId || !account.email || !account.emailVerified) {
    return null;
  }

  if (account.email === PRIMARY_ADMIN_EMAIL) {
    return { uid: account.localId, email: account.email };
  }

  const adminDocRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/adminUsers/${encodeURIComponent(account.localId)}`,
    {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    },
  );
  if (!adminDocRes.ok) return null;

  const adminDoc = (await adminDocRes.json()) as {
    fields?: { active?: { booleanValue?: boolean } };
  };
  if (adminDoc.fields?.active?.booleanValue === true) {
    return { uid: account.localId, email: account.email };
  }

  return null;
}

async function requireAdminMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const admin = await verifyAdminToken(idToken);
    if (!admin) {
      res.status(401).json({ error: 'Authorized admin sign-in required to upload images.' });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  const distDir = path.resolve(process.cwd(), 'dist');

  fs.mkdirSync(uploadsRoot, { recursive: true });
  app.use('/uploads', express.static(uploadsRoot, { maxAge: '7d' }));
  app.use('/uploads', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Uploaded image not found.' });
  });

  app.post(
    '/api/upload',
    requireAdminMiddleware,
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      limit: '5mb',
    }),
    (req: Request, res: Response) => {
      const rawFolder = typeof req.query.folder === 'string' ? req.query.folder : 'products';
      const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'products';

      const contentType = String(req.headers['content-type'] || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      const ext = MIME_TO_EXT[contentType];
      if (!ext) {
        res.status(400).json({ error: 'Only JPG, PNG, and WebP images are supported.' });
        return;
      }

      const payload = req.body;
      if (!Buffer.isBuffer(payload) || payload.length === 0) {
        res.status(400).json({ error: 'Uploaded image file is empty.' });
        return;
      }

      if (payload.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Image size must be 5 MB or smaller.' });
        return;
      }

      const targetDir = path.join(uploadsRoot, folder);
      fs.mkdirSync(targetDir, { recursive: true });

      const fileName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const filePath = path.join(targetDir, fileName);
      fs.writeFileSync(filePath, payload);

      res.json({ url: `/uploads/${folder}/${fileName}` });
    },
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message =
      status === 413
        ? 'Image size must be 5 MB or smaller.'
        : err instanceof Error
          ? err.message
          : 'Unable to process API request.';
    res.status(status).json({ error: message });
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distDir));

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Kavya Enterprises server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
