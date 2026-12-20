import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

// Small "label: value" pairs shown on a project card, e.g. P95 latency: 180ms
const metricSchema = new mongoose.Schema(
  { label: { type: String, trim: true, maxlength: 80 }, value: { type: String, trim: true, maxlength: 80 } },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, trim: true, unique: true },
    description: { type: String, required: true, maxlength: 500 }, // short summary
    detailedDescription: { type: String, default: '', maxlength: 6000 },
    category: { type: String, trim: true, default: '', maxlength: 60 },
    role: { type: String, trim: true, default: '', maxlength: 100 },
    technologies: { type: [String], default: [] },
    problemStatement: { type: String, default: '', maxlength: 3000 },
    technicalSolution: { type: String, default: '', maxlength: 4000 },
    architecture: { type: String, default: '', maxlength: 4000 },
    keyFeatures: { type: [String], default: [] },
    challenges: { type: [String], default: [] },
    liveUrl: { type: String, trim: true, default: '' },
    githubUrl: { type: String, trim: true, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    gallery: { type: [String], default: [] },
    metrics: { type: [metricSchema], default: [] },
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    // Skills are stored as references to the Skill collection (the Mongo version of the old junction table)
    skills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Skill' }],
    order: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(projectSchema);

projectSchema.index({ published: 1, featured: -1, order: 1 });
projectSchema.index({ category: 1 });
projectSchema.index({ title: 'text', description: 'text', technologies: 'text' });

export default mongoose.model('Project', projectSchema);
