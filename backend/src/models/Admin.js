import mongoose from 'mongoose';

// Exactly one admin document lives here. Only the bcrypt hash is stored.
const adminSchema = new mongoose.Schema(
  {
    passwordHash: { type: String, required: true },
    // Bumped on password change, which invalidates every previously issued session token.
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('Admin', adminSchema);
