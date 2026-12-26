import { Router } from 'express';
import Post from '../models/Post.js';
import Settings from '../models/Settings.js';
import asyncHandler from '../lib/asyncHandler.js';

const router = Router();

function siteUrl() {
  const raw = process.env.PUBLIC_SITE_URL || (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0];
  return String(raw || 'http://localhost:5173').trim().replace(/\/+$/, '');
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

router.get('/robots.txt', function (req, res) {
  res.type('text/plain');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', '', 'Sitemap: ' + siteUrl() + '/sitemap.xml', ''].join('\n'));
});

router.get('/sitemap.xml', asyncHandler(async (req, res) => {
  const base = siteUrl();
  const posts = await Post.find({ published: true }).select('slug updatedAt publishedAt').sort({ publishedAt: -1 }).limit(1000).lean();
  const urls = [
    { loc: base + '/', lastmod: new Date().toISOString().slice(0, 10), changefreq: 'weekly', priority: '1.0' },
    { loc: base + '/blog', lastmod: (posts[0] && posts[0].updatedAt) || new Date().toISOString(), changefreq: 'daily', priority: '0.7' },
  ];
  posts.forEach(function (post) {
    urls.push({
      loc: base + '/blog/' + encodeURIComponent(post.slug),
      lastmod: new Date(post.updatedAt || post.publishedAt || Date.now()).toISOString(),
      changefreq: 'monthly',
      priority: '0.6',
    });
  });
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(function (item) {
      return (
        '  <url><loc>' + escapeXml(item.loc) + '</loc><lastmod>' + escapeXml(item.lastmod) + '</lastmod>' +
        '<changefreq>' + item.changefreq + '</changefreq><priority>' + item.priority + '</priority></url>'
      );
    }),
    '</urlset>',
    '',
  ].join('\n');
  res.type('application/xml');
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.send(body);
}));

router.get('/rss.xml', asyncHandler(async (req, res) => {
  const base = siteUrl();
  const [settings, posts] = await Promise.all([
    Settings.getSingleton().catch(() => null),
    Post.find({ published: true })
      .select('title slug excerpt seoDescription category tags publishedAt updatedAt')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(50)
      .lean(),
  ]);
  const siteName = (settings && settings.fullName) || 'Portfolio';
  const description =
    (settings && (settings.blogIntro || settings.seoDescription || settings.tagline)) ||
    'Articles and notes on software engineering.';
  const feedTitle = siteName + ' | Blog';
  const feedUrl = base + '/rss.xml';
  const items = posts.map(function (post) {
    const link = base + '/blog/' + encodeURIComponent(post.slug);
    const date = new Date(post.publishedAt || post.updatedAt || Date.now());
    const summary = post.excerpt || post.seoDescription || '';
    const categories = []
      .concat(post.category ? [post.category] : [])
      .concat(Array.isArray(post.tags) ? post.tags : [])
      .filter(Boolean);
    return [
      '    <item>',
      '      <title>' + escapeXml(post.title) + '</title>',
      '      <link>' + escapeXml(link) + '</link>',
      '      <guid isPermaLink="true">' + escapeXml(link) + '</guid>',
      '      <pubDate>' + escapeXml(Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString()) + '</pubDate>',
      '      <description>' + escapeXml(summary) + '</description>',
      ...categories.map(function (category) { return '      <category>' + escapeXml(category) + '</category>'; }),
      '    </item>',
    ].join('\n');
  });
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>' + escapeXml(feedTitle) + '</title>',
    '    <link>' + escapeXml(base + '/blog') + '</link>',
    '    <description>' + escapeXml(description) + '</description>',
    '    <language>en</language>',
    '    <lastBuildDate>' + escapeXml(new Date().toUTCString()) + '</lastBuildDate>',
    '    <atom:link href="' + escapeXml(feedUrl) + '" rel="self" type="application/rss+xml" />',
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.send(body);
}));

export default router;
