const router = require('express').Router();
const { auth } = require('../middleware');
const { HttpError, wrap } = require('../http');

router.use(auth);
router.post('/chat', wrap(async (req, res) => {
  const { messages, system } = req.body || {};
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) throw new HttpError(400, 'messages: 1-40 items required');
  for (const m of messages)
    if (!m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content || m.content.length > 12000)
      throw new HttpError(400, 'Invalid message');
  const sys = String(system || 'You are ONCO, a concise, helpful personal assistant for tasks, notes, learning and planning.').slice(0, 4000);
  const provider = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
  let r, data, reply;
  if (provider === 'anthropic') {
    if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, 'AI is not configured on the server (ANTHROPIC_API_KEY)');
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 1024, system: sys, messages }),
    });
    data = await r.json().catch(() => ({}));
    if (!r.ok) throw new HttpError(502, data?.error?.message || 'AI provider error');
    reply = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  } else {
    if (!process.env.OPENAI_API_KEY) throw new HttpError(503, 'AI is not configured on the server (OPENAI_API_KEY)');
    r = await fetch((process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'gpt-4o-mini', messages: [{ role: 'system', content: sys }, ...messages] }),
    });
    data = await r.json().catch(() => ({}));
    if (!r.ok) throw new HttpError(502, data?.error?.message || 'AI provider error');
    reply = data.choices?.[0]?.message?.content || '';
  }
  res.json({ reply });
}));
module.exports = router;
