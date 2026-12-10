const path = require('path'), os = require('os'), assert = require('assert');
process.env.DB_FILE = path.join(os.tmpdir(), `onco-test-${Date.now()}.db`);
process.env.JWT_SECRET = 'test-secret';
const app = require('../src/app');
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const call = async (p, method = 'GET', body, token) => {
    const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };
  try {
    assert.equal((await call('/health')).status, 200);
    assert.equal((await call('/tasks')).status, 401);
    let r = await call('/auth/register', 'POST', { email: 'a@b.co', password: 'short' });
    assert.equal(r.status, 400);
    r = await call('/auth/register', 'POST', { email: 'a@b.co', password: 'password123', name: 'Abebe' });
    assert.equal(r.status, 201);
    let { accessToken, refreshToken } = r.body.tokens;
    assert.equal((await call('/auth/register', 'POST', { email: 'a@b.co', password: 'password123' })).status, 409);
    assert.equal((await call('/auth/login', 'POST', { email: 'a@b.co', password: 'wrongpass1' })).status, 401);
    r = await call('/auth/refresh', 'POST', { refreshToken }); assert.equal(r.status, 200); accessToken = r.body.tokens.accessToken;
    r = await call('/tasks', 'POST', { title: 'Test', priority: 'high' }, accessToken); assert.equal(r.status, 201);
    const id = r.body.item.id;
    r = await call('/tasks/' + id, 'PUT', { title: 'Newer', updated_at: Date.now() + 1000 }, accessToken); assert.equal(r.status, 200);
    r = await call('/tasks/' + id, 'PUT', { title: 'Stale', updated_at: 1 }, accessToken); assert.equal(r.status, 409);
    r = await call('/sync/pull?since=0', 'GET', null, accessToken); assert.equal(r.body.changes.tasks.length, 1);
    r = await call('/sync/push', 'POST', { changes: { transactions: [{ id: 'tx1', type: 'expense', amount: 150.5, currency: 'ETB', updated_at: Date.now() }] } }, accessToken);
    assert.equal(r.body.applied, 1);
    r = await call('/tasks/' + id, 'DELETE', null, accessToken); assert.equal(r.status, 200);
    r = await call('/tasks', 'GET', null, accessToken); assert.equal(r.body.items.length, 0);
    r = await call('/auth/change-password', 'POST', { currentPassword: 'password123', newPassword: 'newpassword1' }, accessToken); assert.equal(r.status, 200);
    r = await call('/auth/logout', 'POST', {}, accessToken); assert.equal(r.status, 200);
    assert.equal((await call('/tasks', 'GET', null, accessToken)).status, 401);
    console.log('ALL BACKEND TESTS PASSED');
    srv.close(); process.exit(0);
  } catch (e) { console.error('TEST FAILED', e); srv.close(); process.exit(1); }
});
