import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startDb, stopDb, resetDb } from './helpers.js';
import app from '../src/app.js';
import Post from '../src/models/Post.js';
import Settings from '../src/models/Settings.js';

let previousSiteUrl;

before(async () => {
  await startDb();
});

after(async () => {
  await stopDb();
});

beforeEach(async () => {
  await resetDb();
  previousSiteUrl = process.env.PUBLIC_SITE_URL;
  process.env.PUBLIC_SITE_URL = 'https://example.test';
});

afterEach(() => {
  if (previousSiteUrl === undefined) delete process.env.PUBLIC_SITE_URL;
  else process.env.PUBLIC_SITE_URL = previousSiteUrl;
});

test('robots.txt and sitemap.xml use the public site URL and list only published posts', async () => {
  await Post.create([
    {
      title: 'Older Post',
      slug: 'older-post',
      excerpt: 'Older summary',
      published: true,
      publishedAt: new Date('2026-01-02T03:04:05Z'),
    },
    {
      title: 'Newer Post',
      slug: 'newer-post',
      published: true,
      publishedAt: new Date('2026-02-03T04:05:06Z'),
    },
    { title: 'Draft Post', slug: 'draft-post', published: false },
  ]);

  const robots = await request(app).get('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.headers['content-type'], /text\/plain/);
  assert.match(robots.text, /Disallow: \/admin/);
  assert.match(robots.text, /Disallow: \/api\//);
  assert.match(robots.text, /Sitemap: https:\/\/example\.test\/sitemap\.xml/);

  const sitemap = await request(app).get('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers['content-type'], /application\/xml/);
  assert.match(sitemap.headers['cache-control'], /max-age=600/);
  assert.match(sitemap.text, /<loc>https:\/\/example\.test\/<\/loc>/);
  assert.match(sitemap.text, /<loc>https:\/\/example\.test\/blog<\/loc>/);
  assert.match(sitemap.text, /<loc>https:\/\/example\.test\/blog\/newer-post<\/loc>/);
  assert.match(sitemap.text, /<loc>https:\/\/example\.test\/blog\/older-post<\/loc>/);
  assert.doesNotMatch(sitemap.text, /draft-post/);
});

test('rss.xml returns an escaped RSS 2.0 feed of published posts, newest first', async () => {
  const settings = await Settings.getSingleton();
  settings.fullName = 'Ada Lovelace';
  settings.blogIntro = 'Notes & ideas <for> builders';
  await settings.save();

  await Post.create([
    {
      title: 'Older <Post> & "Friends"',
      slug: 'older-post',
      excerpt: 'Summary with <tags> & ampersands',
      category: 'Engineering',
      tags: ['Node & Express', 'API'],
      published: true,
      publishedAt: new Date('2026-01-02T03:04:05Z'),
    },
    {
      title: 'Newer Post',
      slug: 'newer-post',
      excerpt: 'Newer summary',
      published: true,
      publishedAt: new Date('2026-02-03T04:05:06Z'),
    },
    { title: 'Draft Post', slug: 'draft-post', excerpt: 'Draft summary', published: false },
  ]);

  const res = await request(app).get('/rss.xml');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/rss\+xml/);
  assert.match(res.headers['cache-control'], /max-age=600/);
  assert.match(res.text, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(res.text, /<rss version="2\.0" xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(res.text, /<title>Ada Lovelace \| Blog<\/title>/);
  assert.match(res.text, /<link>https:\/\/example\.test\/blog<\/link>/);
  assert.match(res.text, /<description>Notes &amp; ideas &lt;for&gt; builders<\/description>/);
  assert.match(res.text, /<atom:link href="https:\/\/example\.test\/rss\.xml" rel="self" type="application\/rss\+xml" \/>/);
  assert.match(res.text, /<title>Older &lt;Post&gt; &amp; &quot;Friends&quot;<\/title>/);
  assert.match(res.text, /<description>Summary with &lt;tags&gt; &amp; ampersands<\/description>/);
  assert.match(res.text, /<category>Engineering<\/category>/);
  assert.match(res.text, /<category>Node &amp; Express<\/category>/);
  assert.match(res.text, /<link>https:\/\/example\.test\/blog\/older-post<\/link>/);
  assert.match(res.text, /<guid isPermaLink="true">https:\/\/example\.test\/blog\/older-post<\/guid>/);
  assert.doesNotMatch(res.text, /draft-post/);
  assert.ok(res.text.indexOf('newer-post') < res.text.indexOf('older-post'), 'newest published post should come first');
});
