import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import {
  startDb,
  stopDb,
  resetDb,
  login,
  fresh,
  nextIp,
  clearIntegrationEnv,
  DEFAULT_PASSWORD,
} from './helpers.js';
import app from '../src/app.js';
import Admin from '../src/models/Admin.js';

before(async () => {
  clearIntegrationEnv();
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  clearIntegrationEnv();
  await resetDb();
});

test('login rejects a wrong password with 401 and sets no session cookie', async () => {
  const res = await fresh(request(app).post('/api/auth/login')).send({ password: 'WrongPassword123' });
  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'Invalid email or password.');
  assert.equal(res.headers['set-cookie'], undefined);
  // A security notification is recorded for the failed attempt.
  const { default: Notification } = await import('../src/models/Notification.js');
  const notes = await Notification.find({ type: 'security' });
  assert.equal(notes.length, 1);
});

test('login validates the request body', async () => {
  const res = await fresh(request(app).post('/api/auth/login')).send({ password: '' });
  assert.equal(res.status, 400);
  const missing = await fresh(request(app).post('/api/auth/login')).send({});
  assert.equal(missing.status, 400);
});

test('login issues an HttpOnly session JWT and a readable, session-bound CSRF cookie', async () => {
  const res = await fresh(request(app).post('/api/auth/login')).send({ password: DEFAULT_PASSWORD });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.match(res.body.csrfToken, /^[a-f0-9]{64}$/);

  const setCookies = res.headers['set-cookie'];
  assert.ok(Array.isArray(setCookies));
  const tokenCookie = setCookies.find((cookie) => cookie.startsWith('token='));
  const csrfCookie = setCookies.find((cookie) => cookie.startsWith('csrf_token='));
  assert.ok(tokenCookie, 'session cookie missing');
  assert.ok(csrfCookie, 'csrf cookie missing');
  assert.match(tokenCookie, /HttpOnly/i);
  assert.match(tokenCookie, /SameSite=Lax/i);
  assert.match(tokenCookie, /Path=\//i);
  assert.doesNotMatch(csrfCookie, /HttpOnly/i);
  assert.equal(csrfCookie.split(';')[0].slice('csrf_token='.length), res.body.csrfToken);

  const rawJwt = tokenCookie.split(';')[0].slice('token='.length);
  const payload = jwt.decode(rawJwt);
  assert.equal(payload.role, 'admin');
  assert.equal(payload.sub, String((await Admin.findOne())._id));
  assert.ok(payload.sid);
  assert.equal(payload.tv, 0);
  assert.equal(payload.purpose, undefined);
  assert.ok(payload.exp - payload.iat <= 8 * 3600 + 1);

  const admin = await Admin.findOne();
  assert.ok(admin.lastLoginAt instanceof Date);
});

test('auth helpers stay honest when no admin exists yet', async () => {
  await resetDb({ admin: false });
  const res = await fresh(request(app).post('/api/auth/login')).send({ password: DEFAULT_PASSWORD });
  assert.equal(res.status, 401);
  assert.equal(await Admin.countDocuments(), 0);
});

test('GET /api/auth/me requires a valid session and returns the CSRF token', async () => {
  const session = await login(app);
  const ok = await session.auth(request(app).get('/api/auth/me'), { csrf: false });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.csrfToken, session.csrfToken);

  const anon = await request(app).get('/api/auth/me');
  assert.equal(anon.status, 401);
  assert.equal(anon.body.error, 'Please log in.');
});

test('logout needs the CSRF header and clears both cookies', async () => {
  const session = await login(app);
  const noCsrf = await session.auth(request(app).post('/api/auth/logout'), { csrf: false });
  assert.equal(noCsrf.status, 403);
  assert.match(noCsrf.body.error, /Security token/i);

  const wrongCsrf = await session.auth(request(app).post('/api/auth/logout')).set('X-CSRF-Token', 'f'.repeat(64));
  assert.equal(wrongCsrf.status, 403);

  const ok = await session.auth(request(app).post('/api/auth/logout'));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
  const cleared = (ok.headers['set-cookie'] || []).join('\n');
  assert.match(cleared, /token=;/);
  assert.match(cleared, /csrf_token=;/);

  // Logout bumps tokenVersion so a copied cookie stops working server-side.
  const admin = await Admin.findOne();
  assert.equal(admin.tokenVersion, 1);
  const replay = await session.auth(request(app).get('/api/auth/me'), { csrf: false });
  assert.equal(replay.status, 401);

  // A fresh login still works after logout.
  const again = await login(app);
  assert.equal(again.csrfToken.length, 64);
});

test('tampered, forged or expired session tokens are rejected', async () => {
  const session = await login(app);
  const raw = session.cookieHeader.split('; ').find((part) => part.startsWith('token=')).slice('token='.length);

  const tampered = await request(app).get('/api/auth/me').set('Cookie', 'token=' + raw + 'x');
  assert.equal(tampered.status, 401);

  const [header, , signature] = raw.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ sub: String((await Admin.findOne())._id), role: 'admin', sid: 'attacker-sid', tv: 0 })
  ).toString('base64url');
  const forged = await request(app).get('/api/auth/me').set('Cookie', `token=${header}.${forgedPayload}.${signature}`);
  assert.equal(forged.status, 401);

  const unsigned = Buffer.from(JSON.stringify({ sub: 'x', role: 'admin', sid: 's' })).toString('base64url');
  const noneAlg = await request(app).get('/api/auth/me').set('Cookie', `token=${header}.${unsigned}.`);
  assert.equal(noneAlg.status, 401);

  const expired = jwt.sign(
    { sub: String((await Admin.findOne())._id), role: 'admin', sid: 's', tv: 0 },
    process.env.JWT_SECRET,
    { expiresIn: -10 }
  );
  const expiredRes = await request(app).get('/api/auth/me').set('Cookie', 'token=' + expired);
  assert.equal(expiredRes.status, 401);
});

test('admin mutations require both the session cookie and a matching CSRF header', async () => {
  const payload = { title: 'Test Project', description: 'A project that proves CSRF enforcement.' };

  const anon = await request(app).post('/api/projects').send(payload);
  assert.equal(anon.status, 401);

  const session = await login(app);
  const noCsrf = await session.auth(request(app).post('/api/projects'), { csrf: false }).send(payload);
  assert.equal(noCsrf.status, 403);

  const wrongHeader = await session.auth(request(app).post('/api/projects')).set('X-CSRF-Token', 'a'.repeat(64)).send(payload);
  assert.equal(wrongHeader.status, 403);

  // Header matches cookie but the cookie does not match this session's derived token.
  const sessionBound = await request(app)
    .post('/api/projects')
    .set('Cookie', session.cookieHeader.replace(/csrf_token=[a-f0-9]+/, 'csrf_token=' + 'b'.repeat(64)))
    .set('X-CSRF-Token', 'b'.repeat(64))
    .send(payload);
  assert.equal(sessionBound.status, 403);

  const created = await session.auth(request(app).post('/api/projects')).send(payload);
  assert.equal(created.status, 201);
  assert.equal(created.body.title, 'Test Project');
});

test('change-password rejects a wrong current password, the same password and weak new passwords', async () => {
  const session = await login(app);
  const url = '/api/auth/change-password';

  const noCsrf = await session.auth(request(app).post(url), { csrf: false }).send({ currentPassword: DEFAULT_PASSWORD, newPassword: 'BrandNewPassword456' });
  assert.equal(noCsrf.status, 403);

  const wrongCurrent = await session.auth(request(app).post(url)).send({ currentPassword: 'NotThePassword1', newPassword: 'BrandNewPassword456' });
  assert.equal(wrongCurrent.status, 400);
  assert.match(wrongCurrent.body.error, /current password is incorrect/i);

  const same = await session.auth(request(app).post(url)).send({ currentPassword: DEFAULT_PASSWORD, newPassword: DEFAULT_PASSWORD });
  assert.equal(same.status, 400);
  assert.match(same.body.error, /different from the current/i);

  const short = await session.auth(request(app).post(url)).send({ currentPassword: DEFAULT_PASSWORD, newPassword: 'short' });
  assert.equal(short.status, 400);
  assert.match(short.body.error, /at least 10 characters/i);

  const admin = await Admin.findOne();
  assert.equal(admin.tokenVersion, 0);
});

test('changing the password rotates the session and invalidates every older session immediately', async () => {
  const first = await login(app);
  const second = await login(app);
  const newPassword = 'BrandNewPassword456!';
  const url = '/api/auth/change-password';

  const res = await first.auth(request(app).post(url)).send({ currentPassword: DEFAULT_PASSWORD, newPassword });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.notEqual(res.body.csrfToken, first.csrfToken);

  const rotatedCookies = res.headers['set-cookie'].map((cookie) => cookie.split(';')[0]).join('; ');
  const me = await request(app).get('/api/auth/me').set('Cookie', rotatedCookies);
  assert.equal(me.status, 200);
  assert.equal(me.body.csrfToken, res.body.csrfToken);

  // Both old sessions (same browser and other browser) are signed out.
  const oldOther = await second.auth(request(app).get('/api/auth/me'), { csrf: false });
  assert.equal(oldOther.status, 401);
  const oldSelf = await first.auth(request(app).get('/api/auth/me'), { csrf: false });
  assert.equal(oldSelf.status, 401);

  // The old CSRF token is bound to the old session id and no longer works.
  const oldCsrf = await request(app)
    .post('/api/projects')
    .set('Cookie', rotatedCookies)
    .set('X-CSRF-Token', first.csrfToken)
    .send({ title: 'Should fail', description: 'CSRF token from the previous session' });
  assert.equal(oldCsrf.status, 403);

  // New CSRF + new session works.
  const created = await request(app)
    .post('/api/projects')
    .set('Cookie', rotatedCookies)
    .set('X-CSRF-Token', res.body.csrfToken)
    .send({ title: 'After rotation', description: 'Created with the rotated session' });
  assert.equal(created.status, 201);

  const admin = await Admin.findOne();
  assert.equal(admin.tokenVersion, 1);

  const oldLogin = await fresh(request(app).post('/api/auth/login')).send({ password: DEFAULT_PASSWORD });
  assert.equal(oldLogin.status, 401);
  const newLogin = await login(app, newPassword);
  assert.equal(newLogin.csrfToken.length, 64);
});

test('socket-token requires auth and issues a 120 second admin socket token', async () => {
  const anon = await request(app).get('/api/auth/socket-token');
  assert.equal(anon.status, 401);

  const session = await login(app);
  const res = await session.auth(request(app).get('/api/auth/socket-token'), { csrf: false });
  assert.equal(res.status, 200);
  const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
  assert.equal(payload.role, 'admin');
  assert.equal(payload.purpose, 'socket');
  assert.equal(payload.sid.length > 0, true);
  assert.equal(payload.exp - payload.iat, 120);
});

test('cross-site state-changing requests are rejected by the origin guard', async () => {
  const blocked = await fresh(request(app).post('/api/auth/login'))
    .set('Origin', 'https://evil.example')
    .send({ password: DEFAULT_PASSWORD });
  assert.equal(blocked.status, 403);
  assert.match(blocked.body.error, /origin is not allowed/i);

  const blockedReferer = await fresh(request(app).post('/api/auth/login'))
    .set('Referer', 'https://evil.example/phish')
    .send({ password: DEFAULT_PASSWORD });
  assert.equal(blockedReferer.status, 403);

  const allowed = await request(app)
    .post('/api/auth/login')
    .set('Origin', 'http://localhost:5173')
    .set('X-Forwarded-For', nextIp())
    .send({ password: DEFAULT_PASSWORD });
  assert.equal(allowed.status, 200);
});

test('NoSQL operator keys and dotted paths are rejected in bodies and queries', async () => {
  const operatorLogin = await fresh(request(app).post('/api/auth/login')).send({ password: { $gt: '' } });
  assert.equal(operatorLogin.status, 400);
  assert.equal(operatorLogin.body.error, 'Invalid request fields.');

  const nested = await fresh(request(app).post('/api/messages')).send({
    name: 'A',
    email: 'a@example.test',
    message: 'Hello',
    nested: { $where: 'return true' },
  });
  assert.equal(nested.status, 400);

  const dotted = await fresh(request(app).post('/api/auth/login')).send({ 'password.x': 'value' });
  assert.equal(dotted.status, 400);

  let deep = { leaf: true };
  for (let i = 0; i < 12; i += 1) deep = { nested: deep };
  const tooDeep = await fresh(request(app).post('/api/auth/login')).send({ password: 'value', ...deep });
  assert.equal(tooDeep.status, 400);
  assert.equal(tooDeep.body.error, 'Invalid request fields.');

  const query = await request(app).get('/api/projects?status[$ne]=archived');
  assert.equal(query.status, 400);
  assert.equal(query.body.error, 'Invalid query parameters.');
});

test('unknown API routes return JSON 404 and malformed JSON returns 400', async () => {
  const missing = await request(app).get('/api/does-not-exist');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, 'Not found.');

  const malformed = await fresh(request(app).post('/api/auth/login')).set('Content-Type', 'application/json').send('{"password":');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error, 'Invalid JSON body.');
});

test('login is rate limited after 10 failed attempts from one IP', async () => {
  const ip = nextIp();
  for (let i = 0; i < 10; i += 1) {
    const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ password: 'WrongPassword123' });
    assert.equal(res.status, 401);
  }
  const blocked = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ password: DEFAULT_PASSWORD });
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.error, /Too many login attempts/i);
});
