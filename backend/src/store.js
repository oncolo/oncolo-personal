const { db, supabase } = require('./db');
const RESOURCES = require('./resources.json');
const { HttpError } = require('./http');

const clean = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return v.length > 100000 ? v.slice(0, 100000) : v;
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 100000);
  return null;
};

/** Insert/update with last-write-wins. Returns { applied, row }. */
async function upsert(table, userId, input) {
  const cols = RESOURCES[table];
  if (!cols) throw new HttpError(400, 'Unknown resource');
  if (!input || typeof input.id !== 'string' || !input.id || input.id.length > 64)
    throw new HttpError(400, 'Valid string "id" is required');

  const ua = Number.isFinite(Number(input.updated_at)) ? Number(input.updated_at) : Date.now();

  if (supabase) {
    const { data: cur, error: getErr } = await supabase
      .from(table)
      .select('*')
      .eq('id', input.id)
      .maybeSingle();

    if (getErr && getErr.code !== 'PGRST116') throw new HttpError(500, getErr.message);
    if (cur && String(cur.user_id) !== String(userId)) throw new HttpError(403, 'Forbidden');
    if (cur && Number(cur.updated_at) > ua) return { applied: false, row: cur };

    const row = {
      id: input.id,
      user_id: userId,
      updated_at: ua,
      synced_at: Date.now(),
      deleted: input.deleted ? 1 : 0,
    };
    for (const c of cols) {
      row[c] = clean(input[c]);
    }

    const { data: saved, error: upErr } = await supabase
      .from(table)
      .upsert(row)
      .select('*')
      .single();

    if (upErr) throw new HttpError(500, upErr.message);
    return { applied: true, row: saved };
  }

  // SQLite fallback
  const cur = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(input.id);
  if (cur && cur.user_id !== userId) throw new HttpError(403, 'Forbidden');
  if (cur && cur.updated_at > ua) return { applied: false, row: cur };
  const names = ['id', 'user_id', ...cols, 'updated_at', 'synced_at', 'deleted'];
  const vals = [input.id, userId, ...cols.map((c) => clean(input[c])), ua, Date.now(), input.deleted ? 1 : 0];
  db.prepare(`INSERT OR REPLACE INTO ${table}(${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`).run(...vals);
  return { applied: true, row: db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(input.id) };
}

module.exports = { upsert, RESOURCES, clean };
