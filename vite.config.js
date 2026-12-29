import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import authHandler from './api/auth/[action].js'
import desustreamPageHandler from './api/desustream-page.js'
import imgProxyHandler from './api/img-proxy.js'
import syncHandler from './api/sync.js'

// Dev-only: run serverless handlers locally so changes to them are exercised
// before deploy. /api/trakteer needs a secret key and still proxies to
// production (see AGENTS.md).
const findHandler = (pathname) => {
  const action = pathname.match(/^\/api\/auth\/(\w+)$/)?.[1];
  if (action) return { handler: authHandler, params: { action } };
  const handler = {
    '/api/desustream-page': desustreamPageHandler,
    '/api/img-proxy': imgProxyHandler,
    '/api/sync': syncHandler,
  }[pathname];
  return handler && { handler, params: {} };
};

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : undefined;
};

const localApiDevPlugin = () => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url || '/', 'http://localhost');
      const match = findHandler(url.pathname);
      if (!match) return next();
      // The subset of Vercel's request/response helpers the handlers use.
      req.query = { ...Object.fromEntries(url.searchParams), ...match.params };
      res.status = (code) => { res.statusCode = code; return res; };
      res.send = (body) => { res.end(body); return res; };
      res.json = (body) => {
        res.setHeader('Content-Type', 'application/json');
        return res.send(JSON.stringify(body));
      };
      try {
        req.body = await readBody(req);
        await match.handler(req, res);
      } catch (err) {
        server.config.logger.error(`[local-api] ${url.pathname}: ${err.stack}`);
        res.status(500).json({ error: 'Dev handler failed' });
      }
    });
  },
});

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // Handlers read process.env; without this they would ignore .env files.
  if (command === 'serve') Object.assign(process.env, loadEnv(mode, process.cwd(), ''));

  return {
    plugins: [react(), localApiDevPlugin()],
    server: {
      proxy: {
        '/api': { target: 'https://www.mrfunk.my.id', changeOrigin: true, secure: true },
      },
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
            if (id.includes('@videojs/react')) return 'videojs';
            // Everything the home page shares with the player, down to react's
            // jsx-runtime and the compiler's own helpers. Whatever is left out
            // lands in the videojs chunk and drags the player into every page.
            return /\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\/|@oxc-project/.test(id)
              ? 'react-vendor'
              : undefined;
          },
        },
      },
    },
  };
})
