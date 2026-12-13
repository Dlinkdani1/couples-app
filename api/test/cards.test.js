'use strict';
process.env.APP_ENV = 'dev';
process.env.DEV_TODAY = '2026-12-14';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MemoryStore } = require('../src/lib/store');
const { handle, RateLimiter } = require('../src/lib/handlers');
const { createCouple } = require('../../admin/cli');

async function setup(store = new MemoryStore(), consent = true) {
  const { coupleId, links } = await createCouple(store, 'http://x', '2026-12-14');
  const tok = (l) => l.split('#')[1];
  const deps = { store, limiter: new RateLimiter() };
  const call = (name, method, t, body, params) => handle(name, { method, ip: 'i', body, params, headers: { 'x-app': '1', cookie: `s=${t}` } }, deps);
  const c = { store, coupleId, A: tok(links.A), B: tok(links.B), call };
  if (consent) for (const t of [c.A, c.B]) await call('consent', 'POST', t, { accepted: true, adult: true });
  return c;
}

test('cards: all 30, title/text hidden until revealed', async () => {
  const { A, call } = await setup();
  const r = await call('cards', 'GET', A);
  assert.equal(r.body.length, 30);
  assert.ok(r.body.every((c) => c.title === null && c.text === null && !c.revealed && !c.done));
  const rev = await call('reveal', 'POST', A, undefined, { id: '1' });
  assert.equal(rev.status, 200);
  assert.ok(rev.body.revealed && rev.body.title && rev.body.text);
  const again = (await call('cards', 'GET', A)).body;
  assert.ok(again[0].title && again[1].title === null);
});

test('reveal is idempotent and shared by both partners', async () => {
  const { A, B, call, store, coupleId } = await setup();
  await call('reveal', 'POST', A, undefined, { id: '3' });
  const first = await store.get('Scratch', coupleId, '03');
  const r2 = await call('reveal', 'POST', B, undefined, { id: '3' });
  assert.equal(r2.status, 200);
  assert.equal((await store.get('Scratch', coupleId, '03')).revealedAt, first.revealedAt);
  assert.ok((await call('cards', 'GET', B)).body[2].revealed);
});

test('done before reveal = 409; done after reveal works and is idempotent', async () => {
  const { A, call } = await setup();
  assert.equal((await call('done', 'POST', A, undefined, { id: '2' })).status, 409);
  await call('reveal', 'POST', A, undefined, { id: '2' });
  const d = await call('done', 'POST', A, undefined, { id: '2' });
  assert.equal(d.status, 200); assert.ok(d.body.done);
  assert.equal((await call('done', 'POST', A, undefined, { id: '2' })).status, 200);
});

test('unknown card id = 404; consent gate applies to cards and memories', async () => {
  const { A, call } = await setup();
  for (const id of ['0', '31', 'abc', '1.5']) assert.equal((await call('reveal', 'POST', A, undefined, { id })).status, 404, id);
  const g = await setup(new MemoryStore(), false);
  assert.equal((await g.call('cards', 'GET', g.A)).body.code, 'consent_required');
  assert.equal((await g.call('memoryAdd', 'POST', g.A, { text: 'x' })).status, 403);
});

test('memories: add-only, newest first, me/partner, cardId must be revealed', async () => {
  const { A, B, call } = await setup();
  assert.equal((await call('memoryAdd', 'POST', A, { text: 'x', cardId: 4 })).status, 400); // not revealed
  assert.equal((await call('memoryAdd', 'POST', A, { text: 'x', cardId: 99 })).status, 400);
  assert.equal((await call('memoryAdd', 'POST', A, { text: 'x', cardId: '4' })).status, 400);
  await call('reveal', 'POST', A, undefined, { id: '4' });
  const m1 = await call('memoryAdd', 'POST', A, { text: 'Erster Eintrag', cardId: 4 });
  assert.equal(m1.status, 201); assert.equal(m1.body.cardId, 4);
  await new Promise((r) => setTimeout(r, 5));
  await call('memoryAdd', 'POST', B, { text: 'Zweiter Eintrag' });
  const listA = (await call('memories', 'GET', A)).body;
  assert.deepEqual(listA.map((m) => [m.text, m.author, m.cardId]), [['Zweiter Eintrag', 'partner', null], ['Erster Eintrag', 'me', 4]]);
  assert.equal((await call('memories', 'GET', B)).body[0].author, 'me');
});

test('memory text length: 1..2000 after trim', async () => {
  const { A, call } = await setup();
  assert.equal((await call('memoryAdd', 'POST', A, { text: '   ' })).status, 400);
  assert.equal((await call('memoryAdd', 'POST', A, {})).status, 400);
  assert.equal((await call('memoryAdd', 'POST', A, { text: 'a'.repeat(2001) })).status, 400);
  assert.equal((await call('memoryAdd', 'POST', A, { text: 'a'.repeat(2000) })).status, 201);
});

test('purge removes Scratch and Memory rows', async () => {
  const { A, call, store, coupleId } = await setup();
  await call('reveal', 'POST', A, undefined, { id: '1' });
  await call('memoryAdd', 'POST', A, { text: 'hallo', cardId: 1 });
  assert.equal((await store.list('Scratch', coupleId)).length, 1);
  assert.equal((await store.list('Memory', coupleId)).length, 1);
  assert.equal((await call('data', 'DELETE', A, { confirm: true })).status, 204);
  assert.equal((await store.list('Scratch', coupleId)).length, 0);
  assert.equal((await store.list('Memory', coupleId)).length, 0);
});

test('cross-couple isolation: no access to other couple cards or memories', async () => {
  const store = new MemoryStore();
  const c1 = await setup(store); const c2 = await setup(store);
  await c1.call('reveal', 'POST', c1.A, undefined, { id: '5' });
  await c1.call('memoryAdd', 'POST', c1.A, { text: 'geheim', cardId: 5 });
  assert.equal((await c2.call('cards', 'GET', c2.A)).body[4].revealed, false);
  assert.equal((await c2.call('memories', 'GET', c2.A)).body.length, 0);
  assert.equal((await c2.call('memoryAdd', 'POST', c2.A, { text: 'x', cardId: 5 })).status, 400);
  assert.equal((await c2.call('done', 'POST', c2.A, undefined, { id: '5' })).status, 409);
  // a client cannot choose the couple: forged coupleId in body/params is ignored
  const r = await c2.call('memories', 'GET', c2.A, { coupleId: c1.coupleId }, { coupleId: c1.coupleId });
  assert.equal(r.body.length, 0);
  // deleting couple 2 leaves couple 1 intact
  await c2.call('data', 'DELETE', c2.A, { confirm: true });
  assert.equal((await c1.call('memories', 'GET', c1.A)).body.length, 1);
});
