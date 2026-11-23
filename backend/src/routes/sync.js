const router = require('express').Router();
const { db, supabase } = require('../db');
const { auth } = require('../middleware');
const { HttpError, wrap } = require('../http');
const { upsert, RESOURCES } = require('../store');

router.use(auth);

// GET /api/sync/pull?since=<timestamp>
router.get('/pull', wrap(async (req, res) => {
  const since = Number(req.query.since) || 0;
  const now = Date.now();
  const changes = {};

  if (supabase) {
    for (const t of Object.keys(RESOURCES)) {
      const { data, error } = await supabase
        .from(t)
        .select('*')
        .eq('user_id', req.userId)
        .gte('synced_at', since)
        .limit(5000);
      if (error) throw new HttpError(500, error.message);
      changes[t] = data || [];
    }
    return res.json({ now, changes });
  }

  for (const t of Object.keys(RESOURCES)) {
    changes[t] = db.prepare(`SELECT * FROM ${t} WHERE user_id=? AND synced_at>=? LIMIT 5000`).all(req.userId, since);
  }
  res.json({ now, changes });
}));

// POST /api/sync/push { changes: { table: [rows] } }
router.post('/push', wrap(async (req, res) => {
  const changes = (req.body || {}).changes;
  if (!changes || typeof changes !== 'object') throw new HttpError(400, '"changes" object required');
  const conflicts = {};
  let applied = 0;

  for (const [t, rows] of Object.entries(changes)) {
    if (!RESOURCES[t]) continue;
    if (!Array.isArray(rows) || rows.length > 1000) throw new HttpError(400, `Invalid rows for ${t}`);
    for (const row of rows) {
      const out = await upsert(t, req.userId, row);
      if (out.applied) applied++;
      else (conflicts[t] ||= []).push(out.row);
    }
  }
  res.json({ now: Date.now(), applied, conflicts });
}));

module.exports = router;
