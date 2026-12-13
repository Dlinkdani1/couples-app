import { S } from './strings.de.js';

const root = document.getElementById('app');
let pollTimer = null;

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
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e[k] = v; }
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
  show(card, deleteButton());
}

async function start() {
  clearTimeout(pollTimer);
  const me = await api('GET', 'me');
  if (me.status === 401) return msg(S.noLink);
  if (me.status !== 200) return msg(S.generic, 'error');
  if (!me.data.consent.me) return consentView();
  if (!me.data.consent.partner) return waitConsentView();
  const p = await api('GET', 'puzzle/today');
  if (p.status === 200) puzzleView(p.data); else msg(S.generic, 'error');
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
