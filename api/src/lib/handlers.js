'use strict';
// Framework-free handlers for API contract v1 (vertical slice). Each returns {status, body?, cookie?}.
const { hashToken, TOKEN_RE } = require('./crypto');
const { today, daysBetween } = require('./clock');
const { matches } = require('./match');
const { getPuzzles, getDates } = require('./content');
const { purgeCouple } = require('./store');
const { newId } = require('./crypto');

const CONSENT_VERSION = '2026-12-13';
const COOKIE = 's';
const NOT_FOUND = { status: 404, body: {} };
const NO_SESSION = { status: 401, body: {} };
const invalid = () => ({ status: 400, body: { code: 'invalid' } });
const conflict = () => ({ status: 409, body: { code: 'conflict' } });

// Best-effort limiter for token guessing: 10 failures per IP per 15 min.
class RateLimiter {
  constructor(max = 10, windowMs = 15 * 60 * 1000) { this.max = max; this.windowMs = windowMs; this.m = new Map(); }
  blocked(ip, now = Date.now()) { const e = this.m.get(ip); return !!e && e.reset > now && e.n >= this.max; }
  fail(ip, now = Date.now()) {
    const e = this.m.get(ip);
    if (!e || e.reset <= now) this.m.set(ip, { n: 1, reset: now + this.windowMs }); else e.n++;
  }
}

function readCookie(headers) {
  const raw = headers['cookie'] || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return null;
}
const cookieHeader = (token, maxAge) =>
  `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${maxAge}`;

// Partner row from cookie, or null. coupleId always comes from here, never from the request.
async function auth(req, store) {
  const token = readCookie(req.headers);
  if (!token || !TOKEN_RE.test(token)) return null;
  const p = await store.get('Partner', hashToken(token), 'p');
  return p && p.status === 'active' ? { coupleId: p.coupleId, role: p.role, token } : null;
}

async function consentState(store, a) {
  const rows = await store.list('Consent', a.coupleId);
  const have = new Set(rows.map((r) => r.rowKey));
  return { me: have.has(a.role), partner: have.has(a.role === 'A' ? 'B' : 'A') };
}

async function dayInfo(store, a) {
  const couple = await store.get('Couple', a.coupleId, 'c');
  const date = today();
  const puzzleDay = (Math.max(0, daysBetween(couple.startDate, date)) % 14) + 1;
  return { date, puzzleDay };
}

async function puzzleView(store, a) {
  const { date, puzzleDay } = await dayInfo(store, a);
  const pz = getPuzzles().find((p) => p.id === puzzleDay);
  const other = a.role === 'A' ? 'B' : 'A';
  const mine = await store.get('Answer', a.coupleId, `${date}-${a.role}`);
  const theirs = await store.get('Answer', a.coupleId, `${date}-${other}`);
  const both = !!(mine && theirs);
  return {
    status: 200,
    body: {
      day: puzzleDay, title: pz.title, clue: a.role === 'A' ? pz.clueA : pz.clueB, hint: pz.hint,
      myAnswer: mine ? mine.text : null, partnerAnswered: !!theirs,
      solved: both ? matches(mine.text, pz.acceptedAnswers) && matches(theirs.text, pz.acceptedAnswers) : null,
      solution: both ? pz.answer : null,
    },
  };
}


const cardKey = (id) => String(id).padStart(2, '0');
function cardView(card, row) {
  const revealed = !!(row && row.revealedAt);
  return {
    id: card.id, revealed, done: !!(row && row.doneAt),
    title: revealed ? card.title : null, text: revealed ? card.text : null,
    cost: card.cost, place: card.place, minutes: card.minutes,
  };
}
function findCard(id) {
  const n = /^\d{1,3}$/.test(String(id)) ? Number(id) : NaN;
  return getDates().find((c) => c.id === n) || null;
}
async function isRevealed(store, coupleId, id) {
  const row = await store.get('Scratch', coupleId, cardKey(id));
  return !!(row && row.revealedAt);
}

async function handle(name, req, { store, limiter }) {
  const write = req.method !== 'GET';
  if (write && req.headers['x-app'] !== '1') return { status: 403, body: {} };
  const body = req.body && typeof req.body === 'object' ? req.body : {};

  if (name === 'session') {
    if (limiter.blocked(req.ip)) return { status: 429, body: {}, retryAfter: 900 };
    const token = body.token;
    const p = typeof token === 'string' && TOKEN_RE.test(token) ? await store.get('Partner', hashToken(token), 'p') : null;
    if (!p || p.status !== 'active') { limiter.fail(req.ip); return NOT_FOUND; }
    return { status: 204, cookie: cookieHeader(token, 90 * 24 * 3600) };
  }

  const a = await auth(req, store);
  if (!a) return NO_SESSION;

  if (name === 'data') {
    if (body.confirm !== true) return invalid();
    await purgeCouple(store, a.coupleId);
    return { status: 204, cookie: cookieHeader('', 0) };
  }

  const consent = await consentState(store, a);
  if (name === 'me') {
    const { date, puzzleDay } = await dayInfo(store, a);
    return { status: 200, body: { role: a.role, consent, today: date, puzzleDay } };
  }
  if (name === 'consent') {
    if (body.accepted !== true || body.adult !== true) return invalid();
    if (!consent.me) await store.put('Consent', a.coupleId, a.role, { at: new Date().toISOString(), textVersion: CONSENT_VERSION });
    return { status: 204 };
  }

  // Consent gate: everything below needs BOTH partners.
  if (!(consent.me && consent.partner)) return { status: 403, body: { code: 'consent_required' } };

  if (name === 'puzzle') return puzzleView(store, a);
  if (name === 'answer') {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (text.length < 1 || text.length > 200) return invalid();
    const { date } = await dayInfo(store, a);
    if (await store.get('Answer', a.coupleId, `${date}-${a.role}`)) return conflict();
    await store.put('Answer', a.coupleId, `${date}-${a.role}`, { day: date, role: a.role, text, at: new Date().toISOString() });
    return puzzleView(store, a);
  }
  if (name === 'cards') {
    const rows = new Map((await store.list('Scratch', a.coupleId)).map((r) => [r.rowKey, r]));
    return { status: 200, body: getDates().map((c) => cardView(c, rows.get(cardKey(c.id)))) };
  }
  if (name === 'reveal' || name === 'done') {
    const card = findCard(req.params && req.params.id);
    if (!card) return NOT_FOUND;
    const row = (await store.get('Scratch', a.coupleId, cardKey(card.id))) || { cardId: card.id };
    if (name === 'reveal') {
      if (!row.revealedAt) { row.revealedAt = new Date().toISOString(); await store.put('Scratch', a.coupleId, cardKey(card.id), row); }
    } else {
      if (!row.revealedAt) return conflict();
      if (!row.doneAt) { row.doneAt = new Date().toISOString(); await store.put('Scratch', a.coupleId, cardKey(card.id), row); }
    }
    return { status: 200, body: cardView(card, row) };
  }
  if (name === 'memories') {
    const rows = (await store.list('Memory', a.coupleId)).sort((x, y) => (x.rowKey < y.rowKey ? 1 : -1));
    return { status: 200, body: rows.map((m) => ({ id: m.rowKey, text: m.text, author: m.author === a.role ? 'me' : 'partner', at: m.at, cardId: m.cardId ?? null })) };
  }
  if (name === 'memoryAdd') {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (text.length < 1 || text.length > 2000) return invalid();
    let cardId = null;
    if (body.cardId !== undefined && body.cardId !== null) {
      if (!Number.isInteger(body.cardId) || !findCard(body.cardId) || !(await isRevealed(store, a.coupleId, body.cardId))) return invalid();
      cardId = body.cardId;
    }
    const at = new Date().toISOString();
    const id = at + '-' + newId();
    await store.put('Memory', a.coupleId, id, { text, author: a.role, at, cardId });
    return { status: 201, body: { id, text, author: 'me', at, cardId } };
  }
  return NOT_FOUND;
}

module.exports = { handle, RateLimiter, CONSENT_VERSION, readCookie };
