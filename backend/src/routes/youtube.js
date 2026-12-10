const router = require('express').Router();
const { auth } = require('../middleware');
const { HttpError, wrap } = require('../http');

const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
router.use(auth);
// Search only (YouTube Data API). No audio download/extraction. Playback happens in the official embed on the device.
router.get('/search', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length > 120) throw new HttpError(400, 'q (1-120 chars) required');
  if (!process.env.YOUTUBE_API_KEY) throw new HttpError(503, 'YouTube is not configured on the server (YOUTUBE_API_KEY)');
  const u = new URL('https://www.googleapis.com/youtube/v3/search');
  Object.entries({ part: 'snippet', type: 'video', maxResults: 20, videoCategoryId: '10', q, key: process.env.YOUTUBE_API_KEY, safeSearch: 'moderate' })
    .forEach(([k, v]) => u.searchParams.set(k, String(v)));
  const r = await fetch(u);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = data?.error?.errors?.[0]?.reason;
    if (reason === 'quotaExceeded') throw new HttpError(429, 'YouTube API quota exceeded. Try again later.');
    throw new HttpError(502, data?.error?.message || 'YouTube API error');
  }
  res.json({ items: (data.items || []).map((i) => ({
    id: i.id.videoId, title: decode(i.snippet.title), channel: decode(i.snippet.channelTitle),
    thumbnail: i.snippet.thumbnails?.medium?.url || i.snippet.thumbnails?.default?.url,
  })) });
}));
module.exports = router;
