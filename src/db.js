import { DatabaseSync } from 'node:sqlite';

export function openMerchant(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
  PRAGMA busy_timeout=5000;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL CHECK(amount>0),
    currency TEXT NOT NULL, customer TEXT NOT NULL, fulfillment TEXT NOT NULL
      CHECK(fulfillment IN ('not_delivered','delivered','cancelled','unknown'))
  );
  CREATE TABLE IF NOT EXISTS cases (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id),
    issue TEXT NOT NULL, claimed_reference TEXT, claimed_amount INTEGER, claimed_currency TEXT);
  CREATE TABLE IF NOT EXISTS intents (id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id),
    order_id TEXT NOT NULL REFERENCES orders(id), reference TEXT NOT NULL, amount INTEGER NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('approved','executing','unknown','completed','blocked')),
    provider_refund_id TEXT, reason TEXT, approved_by TEXT NOT NULL, currency TEXT NOT NULL,
    UNIQUE(order_id,reference));
  CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, case_id TEXT NOT NULL,
    kind TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  `);
  // Existing v0.5 databases lack currency on approvals/refunds. Do not infer historical currency.
  if(!db.prepare('PRAGMA table_info(intents)').all().some(x=>x.name==='currency'))db.exec('ALTER TABLE intents ADD COLUMN currency TEXT');
  return db;
}
export function openProvider(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
  PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS payments (
    reference TEXT PRIMARY KEY, status TEXT NOT NULL, amount INTEGER NOT NULL,
    currency TEXT NOT NULL, customer TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS refunds (
    id TEXT PRIMARY KEY, payment_reference TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('processed','pending','failed')), intent_id TEXT NOT NULL UNIQUE, currency TEXT NOT NULL);
  `);
  if(!db.prepare('PRAGMA table_info(refunds)').all().some(x=>x.name==='currency'))db.exec('ALTER TABLE refunds ADD COLUMN currency TEXT');
  return db;
}
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const value=fn(); db.exec('COMMIT'); return value; }
  catch(e) { db.exec('ROLLBACK'); throw e; }
}
export function audit(db, id, kind, detail) {
  db.prepare('INSERT INTO events(case_id,kind,detail) VALUES(?,?,?)').run(id, kind, JSON.stringify(detail));
}
export function readAudit(db,id) {
  return db.prepare('SELECT seq,kind,detail,created_at FROM events WHERE case_id=? ORDER BY seq').all(id)
    .map(v=>({...v, detail:JSON.parse(v.detail)}));
}
