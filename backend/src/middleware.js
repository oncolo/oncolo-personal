const jwt = require('jsonwebtoken');
const { db, supabase } = require('./db');
const { HttpError } = require('./http');

const SECRET = process.env.JWT_SECRET || (() => {
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is required in production');
  console.warn('[warn] JWT_SECRET not set - using insecure dev secret');
  return 'dev-only-secret-change-me';
})();

async function auth(req, _res, next) {
  const h = req.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Missing token'));
  try {
    const p = jwt.verify(token, SECRET);
    if (supabase) {
      const { data } = await supabase
        .from('sessions')
        .select('id')
        .eq('id', p.sid)
        .eq('user_id', p.sub)
        .gt('expires_at', Date.now())
        .maybeSingle();
      if (!data) throw new Error('revoked');
    } else {
      const ok = db.prepare('SELECT 1 FROM sessions WHERE id=? AND user_id=? AND expires_at>?').get(p.sid, p.sub, Date.now());
      if (!ok) throw new Error('revoked');
    }
    req.userId = p.sub;
    req.sid = p.sid;
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}

module.exports = { auth, SECRET };
