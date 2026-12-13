'use strict';
process.env.APP_ENV = 'dev';
process.env.DEV_TODAY = '2026-12-14';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MemoryStore } = require('../src/lib/store');
const { handle, RateLimiter } = require('../src/lib/handlers');
const { normalize, matches } = require('../src/lib/match');
const { createCouple } = require('../../admin/cli');
const { hashToken } = require('../src/lib/crypto');

async function setup() {
  const store = new MemoryStore();
  const { coupleId, links } = await createCouple(store, 'http://x', '2026-12-14');
  const tok = (l) => l.split('#')[1];
  const deps = { store, limiter: new RateLimiter() };
  const call = (name, method, cookieToken, body) => handle(name, {
    method, ip: '1.1.1.1', body,
    headers: { 'x-app': '1', ...(cookieToken ? { cookie: `s=${cookieToken}` } : {}) },
  }, deps);
  return { store, coupleId, A: tok(links.A), B: tok(links.B), call, deps };
}

test('answer matching: case, spaces, hyphens, article, umlaut/NFC', () => {
  assert.equal(normalize('  Der Eis-Berg '), 'eisberg');
  assert.ok(matches('eisberg', ['Eisberg']));
  assert.ok(matches('EIS BERG', ['Eisberg']));
  assert.ok(matches('Führung', ['Führung'])); // decomposed vs composed
  assert.ok(!matches('Eisbär', ['Eisberg']));
  assert.ok(!matches('   ', ['Eisberg']));
});

test('tokens are stored only as hashes; session uniform 404 and lockout', async () => {
  const { store, A, call } = await setup();
  assert.ok(await store.get('Partner', hashToken(A), 'p'));
  assert.equal(await store.get('Partner', A, 'p'), null); // raw token is not a key
  const ok = await call('session', 'POST', null, { token: A });
  assert.equal(ok.status, 204);
  assert.match(ok.cookie, /HttpOnly; Secure; SameSite=Strict; Path=\/api/);
  const bad = await call('session', 'POST', null, { token: 'x'.repeat(22) });
  const bad2 = await call('session', 'POST', null, { token: 'nope' });
  assert.deepEqual([bad.status, bad.body], [404, {}]);
  assert.deepEqual([bad2.status, bad2.body], [404, {}]);
  for (let i = 0; i < 10; i++) await call('session', 'POST', null, { token: 'y'.repeat(22) });
  assert.equal((await call('session', 'POST', null, { token: A })).status, 429);
});

test('writes without X-App header are rejected; no cookie = 401', async () => {
  const { A, deps } = await setup();
  const r = await handle('consent', { method: 'POST', ip: 'i', body: {}, headers: { cookie: `s=${A}` } }, deps);
  assert.equal(r.status, 403);
  const r2 = await handle('me', { method: 'GET', ip: 'i', headers: {} }, deps);
  assert.equal(r2.status, 401);
});

test('consent gate: blocked until BOTH partners consent', async () => {
  const { A, B, call } = await setup();
  assert.equal((await call('puzzle', 'GET', A)).body.code, 'consent_required');
  assert.equal((await call('consent', 'POST', A, { accepted: true })).status, 400); // adult missing
  assert.equal((await call('consent', 'POST', A, { accepted: true, adult: true })).status, 204);
  assert.equal((await call('puzzle', 'GET', A)).status, 403); // partner still missing
  const me = await call('me', 'GET', A);
  assert.deepEqual(me.body.consent, { me: true, partner: false });
  await call('consent', 'POST', B, { accepted: true, adult: true });
  assert.equal((await call('puzzle', 'GET', A)).status, 200);
});

test('puzzle flow: own half only, solution after both answered, second submit 409', async () => {
  const { A, B, call } = await setup();
  for (const t of [A, B]) await call('consent', 'POST', t, { accepted: true, adult: true });
  const pa = (await call('puzzle', 'GET', A)).body;
  const pb = (await call('puzzle', 'GET', B)).body;
  assert.notEqual(pa.clue, pb.clue);
  assert.equal(pa.day, 1);
  assert.equal(pa.solution, null);
  const r1 = await call('answer', 'POST', A, { text: 'Eisberg' });
  assert.equal(r1.body.solved, null);
  assert.equal(r1.body.partnerAnswered, false);
  assert.equal((await call('answer', 'POST', A, { text: 'Eisberg' })).status, 409);
  assert.equal((await call('answer', 'POST', B, { text: 'x'.repeat(201) })).status, 400);
  const r2 = await call('answer', 'POST', B, { text: 'der eis-berg' });
  assert.equal(r2.body.solved, true);
  assert.equal(r2.body.solution, 'Eisberg');
  const wrongA = (await call('puzzle', 'GET', A)).body;
  assert.equal(wrongA.partnerAnswered, true);
});

test('purge: DELETE /data removes all couple data, revokes both tokens', async () => {
  const { store, coupleId, A, B, call } = await setup();
  for (const t of [A, B]) await call('consent', 'POST', t, { accepted: true, adult: true });
  await call('answer', 'POST', A, { text: 'Eisberg' });
  assert.equal((await call('data', 'DELETE', A, {})).status, 400); // confirm missing
  const del = await call('data', 'DELETE', A, { confirm: true });
  assert.equal(del.status, 204);
  assert.match(del.cookie, /Max-Age=0/);
  for (const t of ['Couple', 'Answer', 'Consent', 'Scratch', 'Memory']) assert.equal((await store.list(t, coupleId)).length, 0, t);
  assert.equal((await store.listAll('Partner')).length, 0);
  assert.equal((await call('session', 'POST', null, { token: B })).status, 404); // partner's link is dead too
  assert.equal((await call('me', 'GET', B)).status, 401);
});

test('purge works before consent', async () => {
  const { A, call } = await setup();
  assert.equal((await call('data', 'DELETE', A, { confirm: true })).status, 204);
});
