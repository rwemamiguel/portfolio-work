import { Router } from 'express';
import Settings, { SECTION_KEYS } from '../models/Settings.js';
import asyncHandler from '../lib/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';
import { settingsUpdateSchema, formatZodError } from '../validation/schemas.js';
import { getIo } from '../lib/realtime.js';

const router = Router();

// GET /api/settings - public site configuration
router.get('/', asyncHandler(async (req, res) => {
  res.json(await Settings.getSingleton());
}));

// PUT /api/settings - admin only. The near-black + acid-lime identity is fixed and not configurable.
router.put('/', requireAdmin, asyncHandler(async (req, res) => {
  const parsed = settingsUpdateSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: formatZodError(parsed.error) });
  const data = parsed.data;

  const doc = await Settings.getSingleton();
  for (const [key, value] of Object.entries(data)) {
    if (key === 'sections') {
      const sections = {};
      for (const section of SECTION_KEYS) {
        if (value && typeof value[section] === 'boolean') sections[section] = value[section];
      }
      doc.sections = { ...(doc.sections ? doc.sections.toObject ? doc.sections.toObject() : doc.sections : {}), ...sections };
    } else if (key === 'sectionOrder') {
      const unique = [];
      for (const section of value) {
        if (SECTION_KEYS.includes(section) && !unique.includes(section)) unique.push(section);
      }
      for (const section of SECTION_KEYS) {
        if (!unique.includes(section)) unique.push(section);
      }
      doc.sectionOrder = unique;
    } else {
      doc.set(key, value);
    }
  }
  doc.theme = { accent: '#C6F432', mode: 'dark' }; // the official identity is fixed
  await doc.save();

  // Let every open public tab reflect status / copy changes instantly.
  const io = getIo();
  if (io) io.emit('settings:update', doc.toJSON());

  res.json(doc);
}));

export default router;
