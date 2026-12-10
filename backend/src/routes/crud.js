const express = require('express');
const crypto = require('crypto');
const { db, supabase } = require('../db');
const { auth } = require('../middleware');
const { HttpError, wrap } = require('../http');
const { upsert } = require('../store');

module.exports = (table) => {
  const r = express.Router();
  r.use(auth);

  r.get('/', wrap(async (req, res) => {
    const since = Number(req.query.since) || 0;
    if (supabase) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('user_id', req.userId)
        .eq('deleted', 0)
        .gte('synced_at', since)
        .order('updated_at', { ascending: false })
        .limit(1000);
      if (error) throw new HttpError(500, error.message);
      return res.json({ items: data || [] });
    }
    const rows = db.prepare(`SELECT * FROM ${table} WHERE user_id=? AND deleted=0 AND synced_at>=? ORDER BY updated_at DESC LIMIT 1000`).all(req.userId, since);
    res.json({ items: rows });
  }));

  r.get('/:id', wrap(async (req, res) => {
    if (supabase) {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('id', req.params.id)
        .eq('user_id', req.userId)
        .eq('deleted', 0)
        .maybeSingle();
      if (error) throw new HttpError(500, error.message);
      if (!data) throw new HttpError(404, 'Not found');
      return res.json({ item: data });
    }
    const row = db.prepare(`SELECT * FROM ${table} WHERE id=? AND user_id=? AND deleted=0`).get(req.params.id, req.userId);
    if (!row) throw new HttpError(404, 'Not found');
    res.json({ item: row });
  }));

  r.post('/', wrap(async (req, res) => {
    const out = await upsert(table, req.userId, { ...req.body, id: crypto.randomUUID(), updated_at: Date.now() });
    res.status(201).json({ item: out.row });
  }));

  r.put('/:id', wrap(async (req, res) => {
    const out = await upsert(table, req.userId, { ...req.body, id: req.params.id });
    if (!out.applied) return res.status(409).json({ error: 'Conflict: server has a newer version', item: out.row });
    res.json({ item: out.row });
  }));

  r.delete('/:id', wrap(async (req, res) => {
    if (supabase) {
      const { data, error } = await supabase
        .from(table)
        .update({ deleted: 1, updated_at: Date.now(), synced_at: Date.now() })
        .eq('id', req.params.id)
        .eq('user_id', req.userId)
        .select('id');
      if (error) throw new HttpError(500, error.message);
      if (!data || !data.length) throw new HttpError(404, 'Not found');
      return res.json({ ok: true });
    }
    const info = db.prepare(`UPDATE ${table} SET deleted=1, updated_at=?, synced_at=? WHERE id=? AND user_id=?`).run(Date.now(), Date.now(), req.params.id, req.userId);
    if (!info.changes) throw new HttpError(404, 'Not found');
    res.json({ ok: true });
  }));

  return r;
};
