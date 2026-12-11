// Isolated API for the frontend demo and proxy smoke tests.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const demoLogin = {
  tenantSlug: 'demo',
  email: 'smoke@example.test',
  password: 'smoke-password-1234',
};
const session = { tenantSlug: demoLogin.tenantSlug, role: 'admin', teams: ['backend'] };
const cookie = 'smoke_session=ok; HttpOnly; Secure; SameSite=Lax; Path=/';

export function createFrontendFixture() {
  return createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json');
    if (request.url === '/api/auth/login' && request.method === 'POST') {
      let body = '';
      request.on('data', (chunk) => {
        body += chunk;
      });
      request.on('end', () => {
        let input;
        try {
          input = JSON.parse(body);
        } catch {
          response.writeHead(400).end('{}');
          return;
        }
        if (
          input?.tenantSlug !== demoLogin.tenantSlug ||
          input.email !== demoLogin.email ||
          input.password !== demoLogin.password
        ) {
          response.writeHead(401);
          response.end('{}');
          return;
        }
        response.setHeader('Set-Cookie', cookie);
        response.writeHead(201);
        response.end(JSON.stringify(session));
      });
      return;
    }
    if (request.url === '/api/auth/session') {
      response.writeHead(request.headers.cookie?.includes('smoke_session=ok') ? 200 : 401);
      response.end(JSON.stringify(session));
      return;
    }
    if (request.url === '/api/auth/logout' && request.method === 'POST') {
      response.setHeader('Set-Cookie', `${cookie}; Max-Age=0`);
      response.writeHead(204).end();
      return;
    }
    if (request.method !== 'GET') {
      response
        .writeHead(405)
        .end(JSON.stringify({ message: 'The demo uses a read-only API fixture.' }));
      return;
    }
    const result = request.url.startsWith('/api/metrics')
      ? { metrics: [] }
      : request.url.startsWith('/api/filters')
        ? { services: [], environments: [], statuses: [] }
        : [];
    response.end(JSON.stringify(result));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createFrontendFixture().listen(3001, '0.0.0.0');
}
