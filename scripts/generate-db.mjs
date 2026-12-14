import { createSeedState } from '../src/data/seed.js';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const __dirname = dirname(fileURLToPath(import.meta.url));

const dbPath = join(__dirname, '..', 'auction.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS bids (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS audits (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS feedbacks (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS wallet_topups (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS wallet_transactions (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

const state = createSeedState();

function syncTable(table, items) {
  const insert = db.prepare(`INSERT OR REPLACE INTO ${table} (id, data) VALUES (?, ?)`);
  const insertAll = db.transaction(rows => {
    for (const item of rows) insert.run(item.id, JSON.stringify(item));
  });
  insertAll(items);
}

syncTable('users', state.users);
syncTable('products', state.products);
syncTable('bids', state.bids);
syncTable('payments', state.payments);
syncTable('notifications', state.notifications);
syncTable('audits', state.audits);
syncTable('feedbacks', state.feedbacks);
syncTable('wallet_topups', state.walletTopups);
syncTable('wallet_transactions', state.walletTransactions);
syncTable('announcements', state.announcements);

db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`).run('seeded', '1');
db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`).run('session', JSON.stringify({ currentUserId: null }));

db.close();
console.log(`auction.db үүслээ: ${dbPath}`);
