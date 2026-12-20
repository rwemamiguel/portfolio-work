import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import Admin from '../models/Admin.js';

// Usage: npm run create-admin -- yourNewPassword
// Creates the admin login, or replaces the password if one already exists.
const password = process.argv[2];
if (!password || password.length < 10) {
  console.error('Usage: npm run create-admin -- <password, at least 10 characters>');
  process.exit(1);
}

await connectDb();
const hash = await bcrypt.hash(password, 12);
const existing = await Admin.findOne();
if (existing) {
  existing.passwordHash = hash;
  existing.tokenVersion = (existing.tokenVersion || 0) + 1; // sign out every existing session
  await existing.save();
  console.log('Admin password updated. Existing sessions were signed out.');
} else {
  await Admin.create({ passwordHash: hash });
  console.log('Admin created.');
}
await mongoose.disconnect();
