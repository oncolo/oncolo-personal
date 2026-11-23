import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import resources from '../resources.json';

export type Row = Record<string, any>;
export const RESOURCES = resources as Record<string, string[]>;

let _db: SQLite.SQLiteDatabase | null = null;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

/** On web, each browser session gets its own DB name stored in sessionStorage.
 *  This avoids OPFS lock conflicts from hot-reload or multiple tabs entirely,
 *  since the worker from the previous load may still hold the lock briefly.
 *  Data syncs from the backend on login, so a fresh DB per session is fine. */
function getWebDbName(): string {
  if (typeof sessionStorage === 'undefined') return `onco_web_${Date.now()}.db`;
  const KEY = '_onco_dbsid';
  let sid = sessionStorage.getItem(KEY);
  if (!sid) { sid = Date.now().toString(36); sessionStorage.setItem(KEY, sid); }
  return `onco_web_${sid}.db`;
}

async function openWithRetry(name: string, retries = 4): Promise<SQLite.SQLiteDatabase> {
  for (let i = 0; i < retries; i++) {
    try {
      return await SQLite.openDatabaseAsync(name);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      const isLockErr =
        e?.name === 'NoModificationAllowedError' ||
        msg.includes('Access Handle') ||
        msg.includes('createSyncAccessHandle') ||
        msg.includes('open Access Handle');
      if (isLockErr) {
        if (i < retries - 1) {
          await new Promise((r) => setTimeout(r, 400 * (i + 1)));
          continue;
        }
        if (Platform.OS === 'web') {
          const fallback = `onco_tab_${Date.now()}.db`;
          console.warn('[db] OPFS lock held — using fallback DB:', fallback);
          return await SQLite.openDatabaseAsync(fallback);
        }
      }
      throw e;
    }
  }
  return SQLite.openDatabaseAsync(name);
}

export function db(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return Promise.resolve(_db);
  opening ??= (async () => {
    // On web: use session-scoped name to avoid OPFS lock from prior worker/tab
    const dbName = Platform.OS === 'web' ? getWebDbName() : 'onco.db';
    const d = await openWithRetry(dbName);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        d.closeAsync().catch(() => {});
      });
    }
    await d.execAsync('PRAGMA journal_mode = WAL;');
    await d.execAsync('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);');
    for (const [t, cols] of Object.entries(RESOURCES)) {
      await d.execAsync(
        `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, ${cols.join(',')}, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, dirty INTEGER NOT NULL DEFAULT 1);`
      );
    }
    _db = d;
    return d;
  })();
  return opening;
}

export async function q(sql: string, params: any[] = []): Promise<Row[]> {
  return (await db()).getAllAsync<Row>(sql, params);
}
export async function list(t: string, opts: { order?: string; where?: string; params?: any[] } = {}): Promise<Row[]> {
  return q(`SELECT * FROM ${t} WHERE deleted=0 ${opts.where ? 'AND ' + opts.where : ''} ORDER BY ${opts.order ?? 'updated_at DESC'}`, opts.params ?? []);
}
/** Insert or update a row locally (marks it dirty for sync). Returns the id. */
export async function save(t: string, row: Row): Promise<string> {
  const d = await db();
  const id: string = row.id ?? Crypto.randomUUID();
  const cur = (await d.getFirstAsync<Row>(`SELECT * FROM ${t} WHERE id=?`, [id])) ?? {};
  const merged: Row = { ...cur, ...row, id, updated_at: Date.now(), deleted: 0, dirty: 1 };
  const names = ['id', ...RESOURCES[t], 'updated_at', 'deleted', 'dirty'];
  await d.runAsync(`INSERT OR REPLACE INTO ${t} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`, names.map((n) => merged[n] ?? null));
  return id;
}
export async function remove(t: string, id: string): Promise<void> {
  await (await db()).runAsync(`UPDATE ${t} SET deleted=1, dirty=1, updated_at=? WHERE id=?`, [Date.now(), id]);
}
/** Apply a row from the server/backup with last-write-wins. */
export async function applyRow(t: string, r: Row, dirty: 0 | 1): Promise<void> {
  const d = await db();
  const cur = await d.getFirstAsync<Row>(`SELECT updated_at FROM ${t} WHERE id=?`, [r.id]);
  const ua = Number(r.updated_at) || 0;
  if (cur && cur.updated_at > ua) return;
  const names = ['id', ...RESOURCES[t], 'updated_at', 'deleted', 'dirty'];
  const row: Row = { ...r, updated_at: ua, deleted: r.deleted ? 1 : 0, dirty };
  await d.runAsync(`INSERT OR REPLACE INTO ${t} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`, names.map((n) => row[n] ?? null));
}
export async function wipeLocal(): Promise<void> {
  const d = await db();
  for (const t of Object.keys(RESOURCES)) await d.runAsync(`DELETE FROM ${t}`);
  await d.runAsync(`DELETE FROM kv WHERE k IN ('last_sync','user','picked_tracks','player')`);
}
export async function kvGet(k: string): Promise<string | null> {
  const r = await (await db()).getFirstAsync<{ v: string }>('SELECT v FROM kv WHERE k=?', [k]);
  return r?.v ?? null;
}
export async function kvSet(k: string, v: string): Promise<void> {
  await (await db()).runAsync('INSERT OR REPLACE INTO kv (k,v) VALUES (?,?)', [k, v]);
}
export function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
