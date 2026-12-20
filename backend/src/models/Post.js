import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, unique: true },
    excerpt: { type: String, default: '', maxlength: 500 },
    content: { type: String, default: '' }, // simple markdown: headings, lists, code blocks
    coverImage: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: '', maxlength: 60 },
    tags: { type: [String], default: [] },
    seoTitle: { type: String, trim: true, default: '', maxlength: 180 },
    seoDescription: { type: String, trim: true, default: '', maxlength: 320 },
    readingTime: { type: Number, default: 1 }, // minutes
    published: { type: Boolean, default: false },
    publishedAt: { type: Date },
    views: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(postSchema);

postSchema.index({ published: 1, publishedAt: -1 });
postSchema.index({ category: 1 });
postSchema.index({ tags: 1 });

export default mongoose.model('Post', postSchema);
