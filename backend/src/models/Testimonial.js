import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const testimonialSchema = new mongoose.Schema(
  {
    quote: { type: String, required: true, maxlength: 2000 },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    authorRole: { type: String, trim: true, default: '', maxlength: 120 },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(testimonialSchema);

testimonialSchema.index({ order: 1, createdAt: 1 });

export default mongoose.model('Testimonial', testimonialSchema);
