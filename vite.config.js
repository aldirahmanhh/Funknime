import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import desustreamPageHandler from './api/desustream-page.js'

// https://vite.dev/config/

// Dev-only: serve /api/desustream-page from the real serverless handler
// instead of proxying it to production (where it 404s until deployed).
// Every other /api route still proxies to production (see AGENTS.md).
const localApiHandlers = {
  '/api/desustream-page': desustreamPageHandler,
};
const localApiDevPlugin = () => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const rawUrl = req.url || '';
      const entry = Object.keys(localApiHandlers).find(
        (p) => rawUrl === p || rawUrl.startsWith(`${p}?`),
      );
      if (!entry) return next();
      try {
        const full = new URL(rawUrl, 'http://127.0.0.1');
        const fakeReq = {
          method: req.method,
          query: Object.fromEntries(full.searchParams.entries()),
          headers: req.headers || {},
        };
        const fakeRes = {
          setHeader(k, v) {
            res.setHeader(k, v);
          },
          status(code) {
            res.statusCode = code;
            return {
              json(obj) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(obj));
              },
              send(body) {
                res.end(body);
              },
            };
          },
        };
        await localApiHandlers[entry](fakeReq, fakeRes);
      } catch {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'Dev handler failed' }));
      }
    });
  },
});
export default defineConfig({
  plugins: [react(), localApiDevPlugin()],
  server: {
    historyApiFallback: true,
    proxy: {
      '/api': {
        target: 'https://www.mrfunk.my.id',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path,
      },
    },
  },
  preview: {
    historyApiFallback: true,
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        // Split heavy/shared deps into their own chunks so the home route
        // doesn't have to ship videojs and friends. Vite 8 (Rolldown) requires
        // the function form rather than the object form.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@videojs/react')) return 'videojs';
          if (id.includes('react-router')) return 'react-vendor';
          if (
            id.includes('/react-dom/') ||
            id.endsWith('/react/index.js') ||
            id.includes('/react/cjs/') ||
            id.includes('/scheduler/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
})
