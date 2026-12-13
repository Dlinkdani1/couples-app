import { S } from './strings.de.js';

const root = document.getElementById('app');
let pollTimer = null;
let tab = 'puzzle';
let memoryCard = null; // {id, title} when writing a memory about a card

async function api(method, path, body) {
  const res = await fetch('/api/' + path, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'X-App': '1' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = null;
  try { data = await res.json(); } catch { /* 204 or empty */ }
  return { status: res.status, data };
}

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'role') e.setAttribute('role', v); else if (k.startsWith('aria')) e.setAttribute('aria-' + k.slice(4).toLowerCase(), v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e[k] = v; }
  for (const k of kids) e.append(k);
  return e;
}
function show(...nodes) { root.replaceChildren(...nodes); }
const msg = (t, cls = 'muted') => show(el('p', { class: cls, textContent: t }));

function deleteButton() {
  return el('button', { class: 'link', textContent: S.deleteBtn, onclick: async () => {
    if (!confirm(S.deleteConfirm)) return;
    await api('DELETE', 'data', { confirm: true });
    clearTimeout(pollTimer);
    msg(S.deleted);
  } });
}

function consentView() {
  const adult = el('input', { type: 'checkbox', id: 'adult' });
  const agree = el('input', { type: 'checkbox', id: 'agree' });
  const btn = el('button', { textContent: S.join, disabled: true, onclick: async () => {
    const r = await api('POST', 'consent', { accepted: true, adult: true });
    if (r.status === 204) start(); else msg(S.generic, 'error');
  } });
  const sync = () => { btn.disabled = !(adult.checked && agree.checked); };
  adult.addEventListener('change', sync); agree.addEventListener('change', sync);
  show(el('section', { class: 'card' }, el('h1', { textContent: S.consentTitle }),
    ...S.consentParas.map((t) => el('p', { textContent: t })),
    el('label', {}, adult, ' ' + S.adult), el('br'), el('label', {}, agree, ' ' + S.agree), el('br'), btn), deleteButton());
}

function waitConsentView() {
  show(el('section', { class: 'card' }, el('p', { textContent: S.waitPartner }),
    el('button', { textContent: S.reload, onclick: start })), deleteButton());
  pollTimer = setTimeout(start, 30000);
}

function navView() {
  const tabs = [['puzzle', S.navPuzzle], ['dates', S.navDates], ['memories', S.navMemories]];
  return el('nav', { class: 'nav', ariaLabel: S.navLabel }, ...tabs.map(([k, label]) =>
    el('button', { class: 'tab', textContent: label, ariaCurrent: tab === k ? 'page' : 'false', onclick: () => { tab = k; render(); } })));
}

function puzzleView(p) {
  clearTimeout(pollTimer);
  const card = el('section', { class: 'card' }, el('h1', { textContent: `${S.puzzleTitle}: ${p.title}` }),
    el('p', { textContent: S.yourHalf }), el('p', { class: 'clue', textContent: p.clue }), el('p', { class: 'hint', textContent: p.hint }));
  if (p.solved !== null) {
    card.append(el('p', { class: p.solved ? 'ok' : 'no', textContent: p.solved ? S.solvedYes : S.solvedNo }),
      el('p', { textContent: S.yourAnswer(p.myAnswer) }), el('p', { textContent: S.solutionIs(p.solution) }));
  } else if (p.myAnswer !== null) {
    card.append(el('p', { textContent: S.waitingAnswer(p.myAnswer) }));
    pollTimer = setTimeout(start, 30000);
  } else {
    const input = el('input', { type: 'text', maxLength: 200, id: 'answer', autocomplete: 'off' });
    const err = el('p', { class: 'error' });
    card.append(el('label', { htmlFor: 'answer', textContent: S.answerLabel }), input, err,
      el('button', { textContent: S.send, onclick: async () => {
        const r = await api('POST', 'puzzle/today/answer', { text: input.value });
        if (r.status === 200) puzzleView(r.data); else err.textContent = S.generic;
      } }));
  }
  show(navView(), card, deleteButton());
}

async function start() {
  clearTimeout(pollTimer);
  const me = await api('GET', 'me');
  if (me.status === 401) return msg(S.noLink);
  if (me.status !== 200) return msg(S.generic, 'error');
  if (!me.data.consent.me) return consentView();
  if (!me.data.consent.partner) return waitConsentView();
  render();
}

async function render() {
  clearTimeout(pollTimer);
  if (tab === 'dates') return datesView();
  if (tab === 'memories') return memoriesView();
  const p = await api('GET', 'puzzle/today');
  if (p.status === 200) puzzleView(p.data); else msg(S.generic, 'error');
}

function cardView(c, list) {
  const box = el('article', { class: 'card date' });
  box.append(el('h2', { textContent: c.revealed ? c.title : S.cardN(c.id) }));
  const reveal = async () => {
    const r = await api('POST', `cards/${c.id}/reveal`);
    if (r.status === 200) { Object.assign(c, r.data); fill(); } else msg(S.generic, 'error');
  };
  const fill = () => {
    box.replaceChildren(el('h2', { textContent: c.revealed ? c.title : S.cardN(c.id) }));
    if (!c.revealed) {
      const cover = el('button', { class: 'cover', textContent: S.scratch, ariaLabel: `${S.cardN(c.id)}: ${S.scratch}` });
      let moves = 0;
      cover.addEventListener('click', reveal);
      cover.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') { if (++moves === 8) reveal(); } });
      box.append(cover, el('p', { class: 'muted', textContent: S.scratchHelp }));
      return;
    }
    box.append(el('p', { textContent: c.text }), el('p', { class: 'muted', textContent: S.cardMeta(c) }));
    if (!c.done) {
      box.append(el('button', { textContent: S.doneBtn, onclick: async () => {
        const r = await api('POST', `cards/${c.id}/done`);
        if (r.status === 200) { Object.assign(c, r.data); fill(); } else msg(S.generic, 'error');
      } }));
    } else {
      box.append(el('p', { class: 'ok', textContent: S.doneLabel }),
        el('button', { textContent: S.writeMemory, onclick: () => { memoryCard = { id: c.id, title: c.title }; tab = 'memories'; render(); } }));
    }
  };
  fill();
  return box;
}

async function datesView() {
  const r = await api('GET', 'cards');
  if (r.status !== 200) return msg(S.generic, 'error');
  show(navView(), ...r.data.map((c) => cardView(c)), deleteButton());
}

async function memoriesView() {
  const r = await api('GET', 'memories');
  if (r.status !== 200) return msg(S.generic, 'error');
  const ta = el('textarea', { id: 'memtext', maxLength: 2000, rows: 4 });
  const count = el('span', { class: 'muted', textContent: S.memCount(0) });
  ta.addEventListener('input', () => { count.textContent = S.memCount(ta.value.length); });
  const err = el('p', { class: 'error', role: 'alert' });
  const form = el('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    const body = { text: ta.value };
    if (memoryCard) body.cardId = memoryCard.id;
    const w = await api('POST', 'memories', body);
    if (w.status === 201) { memoryCard = null; memoriesView(); } else err.textContent = S.generic;
  } },
    el('h1', { textContent: S.memTitle }), el('p', { class: 'muted', textContent: S.memNoSensitive }),
    ...(memoryCard ? [el('p', { textContent: S.memAboutCard(memoryCard.title) })] : []),
    el('label', { htmlFor: 'memtext', textContent: S.memLabel }), ta, count, err,
    el('button', { type: 'submit', textContent: S.memSave }));
  const list = r.data.length ? el('ul', { class: 'memories' }, ...r.data.map((m) => el('li', { class: 'card' },
    el('strong', { textContent: m.author === 'me' ? S.me : S.partner }),
    el('span', { class: 'muted', textContent: ' · ' + new Date(m.at).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) }),
    el('p', { class: 'memtext', textContent: m.text })))) : el('p', { class: 'muted', textContent: S.memEmpty });
  show(navView(), form, list, deleteButton());
}

async function init() {
  // Token comes in the URL fragment (never sent to the server). Exchange it, then remove it from the URL.
  const token = decodeURIComponent(location.hash.slice(1));
  if (token) {
    const r = await api('POST', 'session', { token });
    history.replaceState(null, '', location.pathname + location.search);
    if (r.status === 404) return msg(S.badLink, 'error');
    if (r.status === 429) return msg(S.tooMany, 'error');
    if (r.status !== 204) return msg(S.generic, 'error');
  }
  start();
}
init();
