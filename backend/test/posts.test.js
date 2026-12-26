import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startDb, stopDb, resetDb, login } from './helpers.js';
import app from '../src/app.js';

before(async () => {
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  await resetDb();
});

function words(count) {
  return Array.from({ length: count }, (_, index) => 'word' + (index % 7)).join(' ');
}

test('creating a post without reading time calculates it from the content', async () => {
  const session = await login(app);

  const res = await session.auth(request(app).post('/api/posts')).send({
    title: 'Building Reliable APIs',
    content: words(401),
    published: true,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.slug, 'building-reliable-apis');
  assert.equal(res.body.readingTime, 3);
  assert.ok(res.body.publishedAt);

  const publicList = await request(app).get('/api/posts');
  assert.equal(publicList.status, 200);
  assert.equal(publicList.body.length, 1);
  assert.equal(publicList.body[0].readingTime, 3);

  const detail = await request(app).get('/api/posts/slug/building-reliable-apis');
  assert.equal(detail.status, 200);
  assert.match(detail.body.content, /^word0/);

  // An explicit reading time within bounds is preserved.
  const explicit = await session.auth(request(app).post('/api/posts')).send({
    title: 'Explicit Reading Time',
    content: words(50),
    readingTime: 7,
  });
  assert.equal(explicit.status, 201);
  assert.equal(explicit.body.readingTime, 7);

  // Zero is rejected rather than silently replaced.
  const invalid = await session.auth(request(app).post('/api/posts')).send({
    title: 'Invalid Reading Time',
    content: words(50),
    readingTime: 0,
  });
  assert.equal(invalid.status, 400);
});

test('updating a post keeps or recalculates reading time as appropriate', async () => {
  const session = await login(app);
  const created = await session.auth(request(app).post('/api/posts')).send({
    title: 'Reading Time Updates',
    content: words(400),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.readingTime, 2);

  const url = '/api/posts/' + created.body.id;

  // A partial update that does not touch content keeps the stored reading time.
  const titleOnly = await session.auth(request(app).put(url)).send({ title: 'Reading Time Updates (Revised)' });
  assert.equal(titleOnly.status, 200);
  assert.equal(titleOnly.body.readingTime, 2);

  // Changing content with readingTime omitted recalculates from the new body.
  const newContent = await session.auth(request(app).put(url)).send({ content: words(600) });
  assert.equal(newContent.status, 200);
  assert.equal(newContent.body.readingTime, 3);

  // Passing readingTime: null (an empty field in the dashboard) recalculates even without new content.
  const nullReadingTime = await session.auth(request(app).put(url)).send({ readingTime: null });
  assert.equal(nullReadingTime.status, 200);
  assert.equal(nullReadingTime.body.readingTime, 3);

  // An explicit number overrides the automatic estimate.
  const explicit = await session.auth(request(app).put(url)).send({ readingTime: 9 });
  assert.equal(explicit.status, 200);
  assert.equal(explicit.body.readingTime, 9);
});
