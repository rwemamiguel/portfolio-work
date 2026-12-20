import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const experienceSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, required: true, trim: true, maxlength: 140 },
    employmentType: { type: String, trim: true, default: '', maxlength: 60 },
    location: { type: String, trim: true, default: '', maxlength: 120 },
    // Stored as text like "2024-03" (year-month) - easy to type and easy to sort
    startDate: { type: String, required: true, trim: true, maxlength: 10 },
    endDate: { type: String, trim: true, default: '', maxlength: 10 },
    current: { type: Boolean, default: false },
    description: { type: String, default: '', maxlength: 3000 },
    highlights: { type: [String], default: [] }, // responsibilities and achievements
    technologies: { type: [String], default: [] },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(experienceSchema);

experienceSchema.index({ order: 1, createdAt: -1 });

export default mongoose.model('Experience', experienceSchema);
