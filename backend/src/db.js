let createDb;
try {
  const { DatabaseSync } = require('node:sqlite');
  createDb = (filename) => {
    const sdb = new DatabaseSync(filename);
    sdb.pragma = (str) => sdb.exec(`PRAGMA ${str};`);
    sdb.transaction = (fn) => (...args) => {
      sdb.exec('BEGIN');
      try {
        const res = fn(...args);
        sdb.exec('COMMIT');
        return res;
      } catch (err) {
        sdb.exec('ROLLBACK');
        throw err;
      }
    };
    return sdb;
  };
} catch {
  const Database = require('better-sqlite3');
  createDb = (filename) => new Database(filename);
}

const path = require('path');
const fs = require('fs');
const RESOURCES = require('./resources.json');
const { supabase } = require('./supabase');

let db = null;
if (!supabase) {
  const file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'onco.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db = createDb(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, name TEXT,
    password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_hash TEXT NOT NULL, device TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
  `);
  for (const [t, cols] of Object.entries(RESOURCES)) {
    db.exec(`CREATE TABLE IF NOT EXISTS ${t}(
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ${cols.join(',')},
      updated_at INTEGER NOT NULL, synced_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS idx_${t}_sync ON ${t}(user_id, synced_at);`);
  }
}

module.exports = { db, supabase };
