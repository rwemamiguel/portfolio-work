import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 60 },
    slug: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true, default: '', maxlength: 240 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);
cleanJson(categorySchema);

export default mongoose.model('BlogCategory', categorySchema);
