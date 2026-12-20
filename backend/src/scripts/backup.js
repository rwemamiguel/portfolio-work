import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';

// Usage: npm run backup
// The free Atlas cluster has no automatic backups, so this saves every
// collection (except the admin password hash) into backups/backup-<date>.json
await connectDb();
const db = mongoose.connection.db;
const collections = await db.listCollections().toArray();
const dump = {};

for (const info of collections) {
  if (info.name === 'admins') continue;
  dump[info.name] = await db.collection(info.name).find({}).toArray();
}

const folder = path.join(process.cwd(), 'backups');
fs.mkdirSync(folder, { recursive: true });
const file = path.join(folder, 'backup-' + new Date().toISOString().slice(0, 10) + '.json');
fs.writeFileSync(file, JSON.stringify(dump, null, 2));
console.log('Backup saved to ' + file);
await mongoose.disconnect();
