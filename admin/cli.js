#!/usr/bin/env node
'use strict';
// Admin CLI (Danial only). Links are written to a mode-600 file, never printed. Delete the file after sending.
const fs = require('node:fs');
const path = require('node:path');
const { newToken, newId, hashToken } = require('../api/src/lib/crypto');
const { today } = require('../api/src/lib/clock');
const { getStore, purgeCouple } = require('../api/src/lib/store');

async function createCouple(store, baseUrl, startDate) {
  const coupleId = newId();
  const tA = newToken(); const tB = newToken();
  const hashA = hashToken(tA); const hashB = hashToken(tB);
  await store.put('Couple', coupleId, 'c', { startDate, createdAt: new Date().toISOString(), hashA, hashB });
  await store.put('Partner', hashA, 'p', { coupleId, role: 'A', status: 'active' });
  await store.put('Partner', hashB, 'p', { coupleId, role: 'B', status: 'active' });
  return { coupleId, links: { A: `${baseUrl}/c#${tA}`, B: `${baseUrl}/c#${tB}` } };
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const opt = (n, d) => { const i = rest.indexOf('--' + n); return i >= 0 ? rest[i + 1] : d; };
  const store = await getStore();
  if (cmd === 'create-couple') {
    const baseUrl = (opt('base', 'http://localhost:4280')).replace(/\/$/, '');
    const { coupleId, links } = await createCouple(store, baseUrl, opt('start', today()));
    fs.mkdirSync('out', { recursive: true, mode: 0o700 });
    const file = path.join('out', `links-${coupleId}.txt`);
    fs.writeFileSync(file, `Partner A: ${links.A}\nPartner B: ${links.B}\n`, { mode: 0o600 });
    fs.chmodSync(file, 0o600);
    console.log(`Couple ${coupleId} created. Links written to ${file} (not shown here). Delete the file after sending.`);
  } else if (cmd === 'list') {
    for (const c of await store.listAll('Couple')) console.log(c.rowKey === 'c' ? `${c.partitionKey} start=${c.startDate}` : '');
  } else if (cmd === 'purge' && rest[0]) {
    await purgeCouple(store, rest[0]); console.log('purged ' + rest[0]);
  } else if (cmd === 'purge-all') {
    for (const c of await store.listAll('Couple')) await purgeCouple(store, c.partitionKey);
    console.log('all couples purged');
  } else {
    console.log('Usage: npm run admin -- create-couple [--base URL] [--start YYYY-MM-DD] | list | purge <coupleId> | purge-all');
    process.exitCode = 1;
  }
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { createCouple };
