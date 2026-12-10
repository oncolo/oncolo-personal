const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { db, supabase } = require('../db');
const { HttpError, wrap } = require('../http');
const { auth, SECRET } = require('../middleware');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const pub = (u) => ({ id: u.id, email: u.email, name: u.name });
const tokensFor = (uid, sid, refresh) => ({
  accessToken: jwt.sign({ sub: uid, sid }, SECRET, { expiresIn: '15m' }),
  refreshToken: `${sid}.${refresh}`,
});

async function newSession(uid, device) {
  const sid = crypto.randomUUID(), refresh = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 30 * 864e5;
  const dev = String(device || '').slice(0, 120);

  if (supabase) {
    const { error } = await supabase.from('sessions').insert({
      id: sid,
      user_id: uid,
      refresh_hash: sha(refresh),
      device: dev,
      created_at: now,
      expires_at: expiresAt,
    });
    if (error) throw new HttpError(500, error.message);
  } else {
    db.prepare('INSERT INTO sessions(id,user_id,refresh_hash,device,created_at,expires_at) VALUES (?,?,?,?,?,?)')
      .run(sid, uid, sha(refresh), dev, now, expiresAt);
  }
  return tokensFor(uid, sid, refresh);
}

router.post('/register', wrap(async (req, res) => {
  const { email, password, name, device } = req.body || {};
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Valid email required');
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  const e = email.trim().toLowerCase();

  if (supabase) {
    const { data: existing } = await supabase.from('users').select('id').eq('email', e).maybeSingle();
    if (existing) throw new HttpError(409, 'Email already registered');
    const { data: newUser, error } = await supabase.from('users').insert({
      email: e,
      name: String(name || '').slice(0, 80),
      password_hash: bcrypt.hashSync(password, 10),
      created_at: Date.now(),
    }).select('*').single();
    if (error) throw new HttpError(500, error.message);
    const tokens = await newSession(newUser.id, device || req.get('user-agent'));
    return res.status(201).json({ user: pub(newUser), tokens });
  }

  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(e)) throw new HttpError(409, 'Email already registered');
  const info = db.prepare('INSERT INTO users(email,name,password_hash,created_at) VALUES (?,?,?,?)')
    .run(e, String(name || '').slice(0, 80), bcrypt.hashSync(password, 10), Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
  res.status(201).json({ user: pub(user), tokens: await newSession(user.id, device || req.get('user-agent')) });
}));

router.post('/login', wrap(async (req, res) => {
  const { email, password, device } = req.body || {};
  let u;
  if (supabase) {
    const { data } = await supabase.from('users').select('*').eq('email', String(email || '').trim().toLowerCase()).maybeSingle();
    u = data;
  } else {
    u = typeof email === 'string' ? db.prepare('SELECT * FROM users WHERE email=?').get(email.trim().toLowerCase()) : null;
  }
  if (!u || typeof password !== 'string' || !bcrypt.compareSync(password, u.password_hash)) {
    throw new HttpError(401, 'Invalid email or password');
  }
  res.json({ user: pub(u), tokens: await newSession(u.id, device || req.get('user-agent')) });
}));

router.post('/refresh', wrap(async (req, res) => {
  const [sid, refresh] = String((req.body || {}).refreshToken || '').split('.');
  let s;
  if (supabase) {
    const { data } = await supabase.from('sessions').select('*').eq('id', sid).maybeSingle();
    s = data;
  } else {
    s = sid && db.prepare('SELECT * FROM sessions WHERE id=?').get(sid);
  }
  if (!s || !refresh || Number(s.expires_at) < Date.now() || s.refresh_hash !== sha(refresh)) {
    throw new HttpError(401, 'Invalid refresh token');
  }
  const next = crypto.randomBytes(32).toString('hex');
  if (supabase) {
    await supabase.from('sessions').update({ refresh_hash: sha(next) }).eq('id', sid);
  } else {
    db.prepare('UPDATE sessions SET refresh_hash=? WHERE id=?').run(sha(next), sid);
  }
  res.json({ tokens: tokensFor(s.user_id, sid, next) });
}));

router.post('/logout', auth, wrap(async (req, res) => {
  if (supabase) {
    await supabase.from('sessions').delete().eq('id', req.sid);
  } else {
    db.prepare('DELETE FROM sessions WHERE id=?').run(req.sid);
  }
  res.json({ ok: true });
}));

router.get('/me', auth, wrap(async (req, res) => {
  let u;
  if (supabase) {
    const { data } = await supabase.from('users').select('*').eq('id', req.userId).maybeSingle();
    u = data;
  } else {
    u = db.prepare('SELECT * FROM users WHERE id=?').get(req.userId);
  }
  res.json({ user: pub(u) });
}));

router.patch('/me', auth, wrap(async (req, res) => {
  const name = String((req.body || {}).name ?? '').slice(0, 80);
  let u;
  if (supabase) {
    const { data } = await supabase.from('users').update({ name }).eq('id', req.userId).select('*').single();
    u = data;
  } else {
    db.prepare('UPDATE users SET name=? WHERE id=?').run(name, req.userId);
    u = db.prepare('SELECT * FROM users WHERE id=?').get(req.userId);
  }
  res.json({ user: pub(u) });
}));

router.post('/change-password', auth, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  let u;
  if (supabase) {
    const { data } = await supabase.from('users').select('*').eq('id', req.userId).maybeSingle();
    u = data;
  } else {
    u = db.prepare('SELECT * FROM users WHERE id=?').get(req.userId);
  }
  if (!u || typeof currentPassword !== 'string' || !bcrypt.compareSync(currentPassword, u.password_hash)) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new HttpError(400, 'New password must be at least 8 characters');
  }
  const newHash = bcrypt.hashSync(newPassword, 10);
  if (supabase) {
    await supabase.from('users').update({ password_hash: newHash }).eq('id', req.userId);
    await supabase.from('sessions').delete().eq('user_id', req.userId).neq('id', req.sid);
  } else {
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(newHash, req.userId);
    db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').run(req.userId, req.sid);
  }
  res.json({ ok: true });
}));

router.get('/sessions', auth, wrap(async (req, res) => {
  let rows;
  if (supabase) {
    const { data } = await supabase
      .from('sessions')
      .select('id,device,created_at')
      .eq('user_id', req.userId)
      .gt('expires_at', Date.now())
      .order('created_at', { ascending: false });
    rows = data || [];
  } else {
    rows = db.prepare('SELECT id,device,created_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY created_at DESC').all(req.userId, Date.now());
  }
  res.json({ sessions: rows.map((r) => ({ ...r, current: r.id === req.sid })) });
}));

router.delete('/sessions/:id', auth, wrap(async (req, res) => {
  if (supabase) {
    await supabase.from('sessions').delete().eq('id', req.params.id).eq('user_id', req.userId);
  } else {
    db.prepare('DELETE FROM sessions WHERE id=? AND user_id=?').run(req.params.id, req.userId);
  }
  res.json({ ok: true });
}));

module.exports = router;
