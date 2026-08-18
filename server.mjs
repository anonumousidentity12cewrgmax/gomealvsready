/**
 * Local API server for VS Code / npm run dev
 * Fixes: Unexpected token 'i', "import sup"... is not valid JSON
 *
 * Runs on http://localhost:3001
 * Vite proxies /api/* -> this server
 */
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.API_PORT || 3001);
const app = express();

app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

function makeRes(res) {
  let code = 200;
  return {
    statusCode: 200,
    setHeader(k, v) {
      res.setHeader(k, v);
      return this;
    },
    status(c) {
      code = c;
      this.statusCode = c;
      return this;
    },
    json(data) {
      res.status(code).json(data);
      return this;
    },
    end(data) {
      if (data !== undefined) res.status(code).end(data);
      else res.status(code).end();
      return this;
    },
  };
}

app.all('/api/:route', async (req, res) => {
  try {
    const route = String(req.params.route || '').replace(/\.js$/, '');
    if (!route || route.includes('..') || route.includes('/') || route.includes('\\')) {
      return res.status(400).json({ error: 'Invalid route' });
    }

    const filePath = path.join(__dirname, 'api', `${route}.js`);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: `API route not found: ${route}` });
    }

    const mod = await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`);
    const handler = mod.default;
    if (typeof handler !== 'function') {
      return res.status(500).json({ error: 'Invalid API handler' });
    }

    const fakeReq = {
      method: req.method,
      headers: req.headers,
      query: req.query || {},
      body: req.body || {},
      url: req.originalUrl,
    };

    await handler(fakeReq, makeRes(res));

    if (!res.headersSent) {
      res.status(204).end();
    }
  } catch (err) {
    console.error('[API]', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || 'Server error' });
    }
  }
});

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    hasUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL),
    hasService: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
});

app.listen(PORT, () => {
  console.log(`\n✅ GoMeal API running at http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Example: http://localhost:${PORT}/api/menu\n`);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('⚠️  SUPABASE_SERVICE_ROLE_KEY missing in .env');
  }
});
