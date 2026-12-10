require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { RESOURCES } = require('./store');
const crud = require('./routes/crud');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const limiter = (max, windowMs = 60_000) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests' } });
const { supabase } = require('./db');
app.get('/api/health', (_q, r) => r.json({
  ok: true,
  time: Date.now(),
  database: supabase ? 'supabase' : 'sqlite'
}));
app.use('/api/auth', limiter(60), require('./routes/auth'));
app.use('/api/sync', require('./routes/sync'));
app.use('/api/ai', limiter(30), require('./routes/ai'));
app.use('/api/youtube', limiter(60), require('./routes/youtube'));
for (const t of Object.keys(RESOURCES)) app.use('/api/' + t.replace(/_/g, '-'), crud(t));
app.get('/api/docs', (_q, r) => r.json({
  resources: Object.keys(RESOURCES).map((t) => '/api/' + t.replace(/_/g, '-')),
  auth: ['POST /api/auth/register', 'POST /api/auth/login', 'POST /api/auth/refresh', 'POST /api/auth/logout', 'GET|PATCH /api/auth/me', 'POST /api/auth/change-password', 'GET /api/auth/sessions', 'DELETE /api/auth/sessions/:id'],
  other: ['GET /api/sync/pull', 'POST /api/sync/push', 'POST /api/ai/chat', 'GET /api/youtube/search?q='],
  note: 'See docs/API_DOCUMENTATION.md',
}));

app.use((_q, _r, next) => next(Object.assign(new Error('Not found'), { status: 404 })));
// eslint-disable-next-line no-unused-vars
app.use((err, _q, res, _n) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});
module.exports = app;
