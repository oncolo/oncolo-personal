import { api, getTokens, post } from './api';
import { RESOURCES, Row, applyRow, db, kvGet, kvSet } from './db';

let running = false;
/** Two-way sync, last-write-wins. Safe to call often. Offline errors are returned, not thrown. */
export async function sync(): Promise<{ ok: boolean; error?: string }> {
  if (running) return { ok: true };
  if (!(await getTokens())) return { ok: false, error: 'Not signed in' };
  running = true;
  try {
    const d = await db();
    const changes: Record<string, Row[]> = {};
    for (const t of Object.keys(RESOURCES)) {
      const rows = await d.getAllAsync<Row>(`SELECT * FROM ${t} WHERE dirty=1 LIMIT 1000`);
      if (rows.length) changes[t] = rows.map(({ dirty, ...r }) => r);
    }
    if (Object.keys(changes).length) {
      const res = await post('/sync/push', { changes });
      for (const [t, rows] of Object.entries(changes))
        for (const r of rows) await d.runAsync(`UPDATE ${t} SET dirty=0 WHERE id=? AND updated_at=?`, [r.id, r.updated_at]);
      for (const [t, rows] of Object.entries(res.conflicts ?? {}) as [string, Row[]][])
        for (const r of rows) await applyRow(t, r, 0);
    }
    const since = Number(await kvGet('last_sync')) || 0;
    const pull = await api(`/sync/pull?since=${since}`);
    for (const [t, rows] of Object.entries(pull.changes ?? {}) as [string, Row[]][]) {
      if (!RESOURCES[t]) continue;
      for (const r of rows) {
        const local = await d.getFirstAsync<Row>(`SELECT dirty FROM ${t} WHERE id=?`, [r.id]);
        if (local?.dirty) continue; // local unsynced edit wins until pushed
        await applyRow(t, r, 0);
      }
    }
    await kvSet('last_sync', String(pull.now - 2000));
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.message };
  } finally { running = false; }
}
