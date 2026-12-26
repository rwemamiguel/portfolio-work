import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startDb, stopDb, resetDb, login } from './helpers.js';
import app from '../src/app.js';
import Settings from '../src/models/Settings.js';

before(async () => {
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  await resetDb();
});

test('GET /api/settings normalises the legacy name order and theme and persists the correction', async () => {
  await Settings.collection.insertOne({
    singleton: 'main',
    fullName: 'Rwema Miguel',
    theme: { accent: '#0d9488', mode: 'light' },
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const res = await request(app).get('/api/settings');
  assert.equal(res.status, 200);
  assert.equal(res.body.fullName, 'Miguel Rwema');
  assert.deepEqual(res.body.theme, { accent: '#C6F432', mode: 'dark' });

  const stored = await Settings.collection.findOne({ singleton: 'main' });
  assert.equal(stored.fullName, 'Miguel Rwema');
  assert.deepEqual(stored.theme, { accent: '#C6F432', mode: 'dark' });
});

test('PUT /api/settings updates editable fields but keeps the fixed dark acid-lime theme', async () => {
  const session = await login(app);

  const anon = await request(app).put('/api/settings').send({ fullName: 'Intruder' });
  assert.equal(anon.status, 401);

  const res = await session.auth(request(app).put('/api/settings')).send({
    fullName: 'Ada Lovelace',
    tagline: 'Analytical engines & reliable APIs.',
    theme: { accent: '#ff0000', mode: 'light' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.fullName, 'Ada Lovelace');
  assert.equal(res.body.tagline, 'Analytical engines & reliable APIs.');
  assert.deepEqual(res.body.theme, { accent: '#C6F432', mode: 'dark' });

  const stored = await Settings.collection.findOne({ singleton: 'main' });
  assert.equal(stored.fullName, 'Ada Lovelace');
  assert.equal(stored.tagline, 'Analytical engines & reliable APIs.');
  assert.deepEqual(stored.theme, { accent: '#C6F432', mode: 'dark' });
});
