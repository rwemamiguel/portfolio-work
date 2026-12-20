import { Router } from 'express';
import Project from '../models/Project.js';
import crudRouter from '../lib/crudRouter.js';
import asyncHandler from '../lib/asyncHandler.js';
import { projectSchema } from '../validation/schemas.js';

// Projects: manual order, skills populated, drafts hidden from the public list.
const router = crudRouter(Project, {
  populate: 'skills',
  slugFrom: 'title',
  schema: projectSchema,
  publicFilter: { published: { $ne: false } },
  searchFields: ['title', 'description', 'category', 'technologies'],
  filterFields: ['featured', 'published', 'category'],
  prepare: function (data) {
    if (data.skills) data.skills = Array.from(new Set(data.skills));
  },
});

// GET /api/projects/slug/:slug - one published project (case study)
router.get('/slug/:slug', asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').trim().slice(0, 180);
  const project = await Project.findOne({ slug: slug, published: { $ne: false } }).populate('skills');
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  res.json(project);
}));

export default router;
