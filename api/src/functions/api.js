'use strict';
const { app } = require('@azure/functions');
const { handle, RateLimiter } = require('../lib/handlers');
const { getStore } = require('../lib/store');

const limiter = new RateLimiter();
const SECURITY_HEADERS = {
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

function register(name, route, method) {
  app.http(name, {
    route, methods: [method], authLevel: 'anonymous',
    handler: async (request, context) => {
      const headers = Object.fromEntries(request.headers.entries());
      let body;
      if (method !== 'GET') {
        const raw = await request.text();
        if (raw.length > 8192) return { status: 400, jsonBody: { code: 'invalid' }, headers: SECURITY_HEADERS };
        try { body = raw ? JSON.parse(raw) : undefined; } catch { return { status: 400, jsonBody: { code: 'invalid' }, headers: SECURITY_HEADERS }; }
      }
      const ip = (headers['x-forwarded-for'] || '').split(',')[0].trim().replace(/:\d+$/, '') || 'unknown';
      try {
        const r = await handle(name, { method, headers, body, ip, params: request.params }, { store: await getStore(), limiter });
        const h = { ...SECURITY_HEADERS };
        if (r.cookie) h['Set-Cookie'] = r.cookie;
        if (r.retryAfter) h['Retry-After'] = String(r.retryAfter);
        return r.body === undefined ? { status: r.status, headers: h } : { status: r.status, jsonBody: r.body, headers: h };
      } catch (err) {
        context.error('handler error', name, err && err.name); // never log request data
        return { status: 500, jsonBody: {}, headers: SECURITY_HEADERS };
      }
    },
  });
}

register('session', 'session', 'POST');
register('me', 'me', 'GET');
register('consent', 'consent', 'POST');
register('puzzle', 'puzzle/today', 'GET');
register('answer', 'puzzle/today/answer', 'POST');
register('data', 'data', 'DELETE');
register('cards', 'cards', 'GET');
register('reveal', 'cards/{id}/reveal', 'POST');
register('done', 'cards/{id}/done', 'POST');
register('memories', 'memories', 'GET');
register('memoryAdd', 'memories', 'POST');
