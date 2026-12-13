'use strict';
// Storage adapter. Same table design for Azurite, Cosmos DB for Table and the in-memory test store.
// Tables: Partner(PK tokenHash,RK p) Couple(PK coupleId,RK c) Answer(PK coupleId,RK date-role)
//         Consent(PK coupleId,RK role) Scratch/Memory (later).
const TABLES = ['Partner', 'Couple', 'Answer', 'Consent', 'Scratch', 'Memory'];
const COUPLE_TABLES = ['Couple', 'Answer', 'Consent', 'Scratch', 'Memory'];

class MemoryStore {
  constructor() { this.t = Object.fromEntries(TABLES.map((n) => [n, new Map()])); }
  async init() {}
  async get(table, pk, rk) { const e = this.t[table].get(pk + '|' + rk); return e ? { ...e } : null; }
  async put(table, pk, rk, data) { this.t[table].set(pk + '|' + rk, { partitionKey: pk, rowKey: rk, ...data }); }
  async list(table, pk) { return [...this.t[table].values()].filter((e) => e.partitionKey === pk).map((e) => ({ ...e })); }
  async listAll(table) { return [...this.t[table].values()].map((e) => ({ ...e })); }
  async del(table, pk, rk) { this.t[table].delete(pk + '|' + rk); }
}

class TablesStore {
  constructor(connectionString) {
    const { TableClient } = require('@azure/data-tables');
    this.clients = Object.fromEntries(TABLES.map((n) => [n,
      TableClient.fromConnectionString(connectionString, n, { allowInsecureConnection: true })]));
  }
  async init() { for (const c of Object.values(this.clients)) await c.createTable(); }
  async get(table, pk, rk) {
    try { return await this.clients[table].getEntity(pk, rk); } catch (e) { if (e.statusCode === 404) return null; throw e; }
  }
  async put(table, pk, rk, data) { await this.clients[table].upsertEntity({ partitionKey: pk, rowKey: rk, ...data }, 'Replace'); }
  async list(table, pk) {
    const out = [];
    for await (const e of this.clients[table].listEntities({ queryOptions: { filter: `PartitionKey eq '${String(pk).replace(/'/g, "''")}'` } })) out.push(e);
    return out;
  }
  async listAll(table) { const out = []; for await (const e of this.clients[table].listEntities()) out.push(e); return out; }
  async del(table, pk, rk) { try { await this.clients[table].deleteEntity(pk, rk); } catch (e) { if (e.statusCode !== 404) throw e; } }
}

// Full purge of one couple: all rows of the couple and both partner token rows.
async function purgeCouple(store, coupleId) {
  const couple = await store.get('Couple', coupleId, 'c');
  if (couple) for (const h of [couple.hashA, couple.hashB]) await store.del('Partner', h, 'p');
  for (const t of COUPLE_TABLES) for (const e of await store.list(t, coupleId)) await store.del(t, e.partitionKey, e.rowKey);
}

let shared;
async function getStore() {
  if (!shared) {
    shared = process.env.STORE === 'memory' ? new MemoryStore() : new TablesStore(process.env.TABLES_CONNECTION || 'UseDevelopmentStorage=true');
    await shared.init();
  }
  return shared;
}
module.exports = { MemoryStore, TablesStore, purgeCouple, getStore };
