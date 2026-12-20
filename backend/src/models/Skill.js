import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const SKILL_CATEGORIES = [
  'Languages',
  'Frontend',
  'Backend',
  'Databases',
  'DevOps',
  'Cloud',
  'Mobile',
  'Tools',
  'Other',
  // legacy category names kept so existing imported data keeps working
  'Backend & Databases',
  'Cloud & DevOps',
];

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 80 },
    category: { type: String, enum: SKILL_CATEGORIES, required: true },
    icon: { type: String, trim: true, default: '', maxlength: 60 }, // lucide icon name, e.g. "Database"
    proficiency: { type: Number, min: 0, max: 100, default: 50 },
    yearsExperience: { type: Number, min: 0, max: 60, default: null },
    featured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(skillSchema);

skillSchema.index({ order: 1, createdAt: 1 });
skillSchema.index({ category: 1, order: 1 });

export default mongoose.model('Skill', skillSchema);
