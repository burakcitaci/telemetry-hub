import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createFrontendFixture, demoLogin } from './fixtures/frontend-backend.mjs';

const smoke = process.argv[2] === '--smoke';
if (process.argv.length > (smoke ? 3 : 2)) {
  throw new Error('Usage: node scripts/frontend-demo.mjs [--smoke]');
}

const root = fileURLToPath(new URL('../apps/frontend/', import.meta.url));
const api = createFrontendFixture();
let vite;
try {
  api.listen(0, '127.0.0.1');
  await once(api, 'listening');
  vite = await createServer({
    root,
    define: { 'import.meta.env.VITE_BACKEND_URL': JSON.stringify('/') },
    server: {
      host: 'localhost',
      ...(smoke ? { port: 0, strictPort: true } : {}),
      proxy: { '/api': { target: `http://127.0.0.1:${api.address().port}` } },
    },
  });
  await vite.listen();
  const origin = `http://localhost:${vite.httpServer.address().port}`;

  if (smoke) {
    const { launchBrowser } = await import('../apps/frontend/tests/browser-harness.mjs');
    const { checkFrontendLogin } = await import('./fixtures/frontend-browser.mjs');
    const browser = await launchBrowser();
    try {
      await browser.navigate(`${origin}/login`);
      await checkFrontendLogin(browser, origin);
      console.log(
        'Browser login, session cookie and same-origin API requests passed without containers.',
      );
    } finally {
      await browser.close();
    }
  } else {
    console.log(
      `Read-only Telemetry Hub demo at ${origin}\nSign in as ${demoLogin.tenantSlug} / ${demoLogin.email} / ${demoLogin.password}`,
    );
    await new Promise((stop) => {
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    });
  }
} finally {
  api.closeAllConnections();
  try {
    await vite?.close();
  } finally {
    if (api.listening) await new Promise((stop) => api.close(stop));
  }
}
