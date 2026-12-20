import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

// Catalogue of files uploaded to Cloudinary so the Media Library can list and delete them.
const mediaSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'resume'], default: 'image' },
    format: { type: String, default: '' },
    bytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    originalName: { type: String, default: '', maxlength: 260 },
    folder: { type: String, default: '' },
  },
  { timestamps: true }
);
cleanJson(mediaSchema);

mediaSchema.index({ createdAt: -1 });
mediaSchema.index({ type: 1, createdAt: -1 });

export default mongoose.model('Media', mediaSchema);
