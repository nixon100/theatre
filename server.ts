import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cinemaRouter } from './server/routes/cinemaRoutes.ts';
import { cinemaStore } from './server/store/cinemaStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const HMR_DISABLED = process.env.DISABLE_HMR === 'true';

async function startServer() {
  await cinemaStore.init();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', cinemaRouter);

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  // Serve the freshly compiled single-bundle dist/ when HMR is disabled (AI Studio preview)
  // or in production — cuts initial page-load requests from ~45 Vite module fetches to ~5,
  // preventing proxy "Rate exceeded." bursts while still serving the latest build immediately.
  const useCompiledBundle = (IS_PROD || HMR_DISABLED) && fs.existsSync(distIndex);

  if (!useCompiledBundle) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !HMR_DISABLED,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1d',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.join(distDir, 'src', 'assets'), {
        maxAge: '1d',
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Lumière 3D Cinema listening on http://0.0.0.0:${PORT} (${useCompiledBundle ? 'bundled' : 'vite-dev'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start Lumière 3D Cinema server:', err);
  process.exit(1);
});
