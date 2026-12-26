import Post from '../models/Post.js';
import crudRouter from '../lib/crudRouter.js';
import asyncHandler from '../lib/asyncHandler.js';
import { postSchema } from '../validation/schemas.js';

// Blog posts. The public list only shows published posts and leaves out the
// (long) content field; the full post is fetched by slug.
const router = crudRouter(Post, {
  sort: { publishedAt: -1, createdAt: -1 },
  publicFilter: { published: true },
  publicSelect: '-content',
  slugFrom: 'title',
  schema: postSchema,
  searchFields: ['title', 'excerpt', 'category', 'tags'],
  filterFields: ['published', 'category'],
  prepare: function (data, existing) {
    // Stamp the publish date the first time a post goes live.
    const alreadyHasDate = existing && existing.publishedAt;
    if (data.published && !alreadyHasDate) data.publishedAt = new Date().toISOString();
    if (data.publishedAt === '' || data.publishedAt === null) delete data.publishedAt;
    // Leaving reading time empty auto-calculates it from the article body (~200 words/min).
    if (data.readingTime === null || data.readingTime === undefined) {
      if (data.readingTime === null || data.content !== undefined || !existing) {
        const content = data.content !== undefined ? data.content : (existing && existing.content) || '';
        const words = String(content).trim().split(/\s+/).filter(Boolean).length;
        data.readingTime = Math.max(1, Math.ceil(words / 200));
      } else {
        delete data.readingTime;
      }
    }
    if (data.tags) data.tags = Array.from(new Set(data.tags.map((tag) => tag.trim()).filter(Boolean)));
    if (data.slug === '') delete data.slug;
  },
});

// GET /api/posts/slug/:slug - one published post with its full content
router.get('/slug/:slug', asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().slice(0, 180);
  const post = await Post.findOne({ slug: slug, published: true });
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  res.json(post);
}));

export default router;
