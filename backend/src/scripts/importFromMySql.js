import 'dotenv/config';
import mongoose from 'mongoose';
import mysql from 'mysql2/promise';
import { connectDb } from '../config/db.js';
import Skill, { SKILL_CATEGORIES } from '../models/Skill.js';
import Project from '../models/Project.js';
import Testimonial from '../models/Testimonial.js';
import Settings from '../models/Settings.js';

// One-time copy of your old MySQL content into MongoDB.
//
// 1. Add these to backend/.env (they are only used by this script):
//      MYSQL_HOST=127.0.0.1   MYSQL_USER=root   MYSQL_PASSWORD=   MYSQL_DATABASE=portfolio_db
// 2. Run:  npm install   then   npm run import-mysql
//
// Safe to run twice: skills and projects are matched by name / slug and updated, not duplicated.
// Project images are NOT copied (the old files lived on your computer's disk) - re-upload them
// from the admin panel and they will go to Cloudinary.

function parseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (err) {
    return fallback;
  }
}

const sql = await mysql.createConnection({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'portfolio_db',
});
await connectDb();

// ---- Skills ----
const [skillRows] = await sql.query('SELECT * FROM skills ORDER BY id');
const newSkillId = {}; // old MySQL id -> new Mongo _id
let order = 0;
for (const row of skillRows) {
  const category = SKILL_CATEGORIES.indexOf(row.category) !== -1 ? row.category : 'Backend & Databases';
  const skill = await Skill.findOneAndUpdate(
    { name: row.name },
    { name: row.name, category: category, proficiency: row.proficiency_percentage, order: order++ },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  newSkillId[row.id] = skill._id;
}
console.log('Skills imported: ' + skillRows.length);

// ---- Projects (and their skill links) ----
const [projectRows] = await sql.query('SELECT * FROM projects ORDER BY featured DESC, created_at DESC');
const [linkRows] = await sql.query('SELECT * FROM project_skills');
order = 0;
for (const row of projectRows) {
  const skillIds = linkRows
    .filter(function (link) { return link.project_id === row.id; })
    .map(function (link) { return newSkillId[link.skill_id]; })
    .filter(Boolean);

  await Project.findOneAndUpdate(
    { slug: row.slug },
    {
      title: row.title,
      slug: row.slug,
      description: row.description,
      role: row.role || '',
      liveUrl: row.live_url || '',
      githubUrl: row.github_url || '',
      imageUrl: '',
      metrics: parseJson(row.impact_metrics, []),
      featured: Boolean(row.featured),
      skills: skillIds,
      order: order++,
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
}
console.log('Projects imported: ' + projectRows.length);

// ---- Testimonials ----
const [testimonialRows] = await sql.query('SELECT * FROM testimonials ORDER BY id');
order = 0;
for (const row of testimonialRows) {
  await Testimonial.findOneAndUpdate(
    { quote: row.quote },
    { quote: row.quote, authorName: row.author_name, authorRole: row.author_role || '', order: order++ },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
}
console.log('Testimonials imported: ' + testimonialRows.length);

// ---- Settings ----
const [settingsRows] = await sql.query('SELECT * FROM site_settings WHERE id = 1');
if (settingsRows.length > 0) {
  const row = settingsRows[0];
  const photo = row.photo_url && row.photo_url.indexOf('/images') === 0 ? row.photo_url : '/images/profile.jpg';
  await Settings.findOneAndUpdate(
    { singleton: 'main' },
    {
      fullName: row.full_name || 'Miguel Rwema',
      tagline: row.tagline || '',
      bio: row.bio || '',
      strengths: parseJson(row.strengths, []),
      interests: row.interests || '',
      email: row.email || '',
      githubUrl: row.github_url || '',
      linkedinUrl: row.linkedin_url || '',
      discordUrl: row.discord_url || '',
      twitterUrl: row.twitter_url || '',
      calendarUrl: row.calendar_url || '',
      photoUrl: photo,
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  console.log('Settings imported.');
}

await sql.end();
await mongoose.disconnect();
console.log('Done.');
