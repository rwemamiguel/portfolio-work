import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import Settings, { SECTION_KEYS } from '../models/Settings.js';
import Skill from '../models/Skill.js';
import Project from '../models/Project.js';
import Experience from '../models/Experience.js';
import Post from '../models/Post.js';
import Testimonial from '../models/Testimonial.js';

// Idempotent importer for the supplied portfolio content pack.
//
// Usage: npm run seed-content
//
// - Settings are populated from the pack (plus copy recommended by the content guide).
// - Skills, projects, experience entries and blog drafts are inserted only when a record
//   with the same natural key is missing, so re-running never duplicates records and
//   never overwrites later edits made in the admin dashboard.
// - Project images live in backend/uploads/projects and are stored as /uploads/... paths.
// - Blog posts are always created as unpublished drafts.
// - Sample testimonials in the pack are intentionally never seeded.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentPath = path.join(__dirname, '../data/portfolio-content.json');
const projectUploadsDir = path.resolve(__dirname, '../../uploads/projects');

const pack = JSON.parse(fs.readFileSync(contentPath, 'utf8'));

// Copy recommended by PORTFOLIO-CONTENT-GUIDE.md sections 3, 4, 5 and 6.
// Everything remains editable in Website Settings after seeding.
const GUIDE_COPY = {
  title: 'Software Developer',
  heroIntro:
    "I'm Miguel Rwema, a software developer focused on full-stack web applications. I enjoy connecting clean user interfaces with dependable backend services, well-structured data and practical product thinking.",
  engineeringFocus:
    'Full-stack product development: connecting React interfaces, API endpoints and persistent data. Backend engineering: Express.js services, REST API design, validation and authentication workflows. Data modelling: relational database work with MySQL and Prisma and ongoing exploration of MongoDB. Real-time experiences: learning and applying Socket.IO for live updates and interactive features. Product-minded implementation: understanding the workflow and user need before choosing the implementation.',
  engineeringPhilosophy: [
    'Understand the problem before selecting the technology.',
    'Prefer clear, maintainable code over unnecessary complexity.',
    'Keep business rules and sensitive validation on the server.',
    'Design APIs and data structures around real user workflows.',
    'Treat security, accessibility and error handling as part of the feature, not optional polish.',
    'Build in small, testable increments and document important decisions.',
    'Use feedback and testing to improve the product continuously.',
  ].join('\n'),
  approach:
    'I enjoy understanding how a system should work before implementing it: identifying the users, mapping the main workflows, modelling the data and deciding how the frontend and backend should communicate.',
};

// Defaults that existed in Website Settings before the content pack was applied. On an
// existing database these legacy placeholder values are safe to replace on the first seed;
// any other non-empty value is treated as an admin edit and left untouched on later runs.
const LEGACY_SETTING_DEFAULTS = {
  fullName: 'Rwema Miguel',
  title: 'Software Engineer',
  tagline: 'Aspiring full-stack developer, focused on backend development with JavaScript.',
  bio: 'Software development student building practical, full-stack web applications with JavaScript, React, Node.js and Express. Comfortable across the stack, with a particular interest in backend work.',
  strengths: ['Full-stack web development', 'Software architecture & design', 'Backend systems in JavaScript'],
  interests: 'AI and machine learning, cloud computing, and hosting ICT seminars.',
  location: 'Kigali, Rwanda',
  photoUrl: '/images/profile.jpg',
  status: 'available',
};

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function readingTime(content) {
  const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function projectImageUrl(imageUrl) {
  if (!imageUrl) return '';
  const filename = path.basename(imageUrl);
  const localPath = path.join(projectUploadsDir, filename);
  if (!fs.existsSync(localPath)) {
    throw new Error('Missing project image in backend/uploads/projects: ' + filename);
  }
  return '/uploads/projects/' + filename;
}

async function seedSettings() {
  const source = pack.settings || {};
  const updates = {
    fullName: source.fullName,
    title: GUIDE_COPY.title,
    tagline: source.tagline || '',
    heroIntro: GUIDE_COPY.heroIntro,
    engineeringFocus: GUIDE_COPY.engineeringFocus,
    bio: source.bio || '',
    strengths: Array.isArray(source.strengths) ? source.strengths : [],
    engineeringPhilosophy: GUIDE_COPY.engineeringPhilosophy,
    approach: GUIDE_COPY.approach,
    interests: source.interests || '',
    location: source.location || '',
    email: source.email || '',
    phone: source.phone || '',
    githubUrl: source.githubUrl || '',
    githubUsername: source.githubUsername || '',
    linkedinUrl: source.linkedinUrl || '',
    discordUrl: source.discordUrl || '',
    twitterUrl: source.twitterUrl || '',
    instagramUrl: source.instagramUrl || '',
    calendarUrl: source.calendarUrl || '',
    photoUrl: source.photoUrl || '/images/profile.jpg',
    status: source.status || 'available',
    statusText: source.statusText || '',
  };

  for (const key of Object.keys(updates)) {
    if (updates[key] === undefined) delete updates[key];
  }

  const existing = await Settings.findOne({ singleton: 'main' }).lean();
  const toSet = {};

  // Seed missing/empty fields and the old schema placeholders, but preserve anything the
  // admin has already customised so re-running the seed is safe.
  for (const key of Object.keys(updates)) {
    const current = existing ? existing[key] : undefined;
    const legacy = LEGACY_SETTING_DEFAULTS[key];
    const isEmpty =
      current === undefined ||
      current === null ||
      (typeof current === 'string' && current.trim() === '') ||
      (Array.isArray(current) && current.length === 0);
    const isLegacyPlaceholder =
      legacy !== undefined &&
      (Array.isArray(legacy) ? JSON.stringify(current) === JSON.stringify(legacy) : current === legacy);
    const alreadyMatches = Array.isArray(updates[key])
      ? JSON.stringify(current) === JSON.stringify(updates[key])
      : current === updates[key];

    if ((isEmpty || isLegacyPlaceholder) && !alreadyMatches) toSet[key] = updates[key];
  }

  await Settings.updateOne(
    { singleton: 'main' },
    {
      ...(Object.keys(toSet).length ? { $set: toSet } : {}),
      $setOnInsert: {
        singleton: 'main',
        sections: Object.fromEntries(SECTION_KEYS.map((key) => [key, true])),
        sectionOrder: SECTION_KEYS,
      },
    },
    { upsert: true }
  );

  return {
    populated: Object.keys(toSet).length,
    preserved: Object.keys(updates).length - Object.keys(toSet).length,
  };
}

async function seedSkills() {
  const skills = Array.isArray(pack.skills) ? pack.skills : [];
  let inserted = 0;

  for (let index = 0; index < skills.length; index += 1) {
    const skill = skills[index];
    const result = await Skill.updateOne(
      { name: skill.name },
      {
        $setOnInsert: {
          name: skill.name,
          category: skill.category,
          icon: skill.icon || '',
          proficiency: skill.proficiency ?? 50,
          yearsExperience: skill.yearsExperience ?? null,
          featured: Boolean(skill.featured),
          order: skill.order ?? index,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount) inserted += 1;
  }

  return { total: skills.length, inserted };
}

async function seedProjects() {
  const projects = Array.isArray(pack.projects) ? pack.projects : [];
  const skillNames = Array.from(
    new Set(projects.flatMap((project) => (Array.isArray(project.skillNames) ? project.skillNames : [])))
  );
  const skillDocs = await Skill.find({ name: { $in: skillNames } }).select('_id name');
  const skillIdByName = new Map(skillDocs.map((skill) => [skill.name, skill._id]));

  let inserted = 0;

  for (let index = 0; index < projects.length; index += 1) {
    const project = projects[index];
    const linkedSkills = (Array.isArray(project.skillNames) ? project.skillNames : []).map((name) => {
      const id = skillIdByName.get(name);
      if (!id) throw new Error('Project "' + project.title + '" references an unknown skill: ' + name);
      return id;
    });

    const result = await Project.updateOne(
      { slug: project.slug },
      {
        $setOnInsert: {
          title: project.title,
          slug: project.slug,
          description: project.description,
          detailedDescription: project.detailedDescription || '',
          category: project.category || '',
          role: project.role || '',
          technologies: Array.isArray(project.technologies) ? project.technologies : [],
          problemStatement: project.problemStatement || '',
          technicalSolution: project.technicalSolution || '',
          architecture: project.architecture || '',
          keyFeatures: Array.isArray(project.keyFeatures) ? project.keyFeatures : [],
          challenges: Array.isArray(project.challenges) ? project.challenges : [],
          liveUrl: project.liveUrl || '',
          githubUrl: project.githubUrl || '',
          imageUrl: projectImageUrl(project.imageUrl),
          gallery: Array.isArray(project.gallery) ? project.gallery : [],
          metrics: Array.isArray(project.metrics)
            ? project.metrics
                .filter((metric) => metric && (metric.label || metric.value))
                .map((metric) => ({ label: metric.label || '', value: metric.value || '' }))
            : [],
          featured: Boolean(project.featured),
          published: true,
          skills: linkedSkills,
          order: index,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount) inserted += 1;
  }

  return { total: projects.length, inserted };
}

async function seedExperience() {
  const entries = Array.isArray(pack.experience) ? pack.experience : [];
  let inserted = 0;
  let datePlaceholders = 0;

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    // The existing Experience schema/API requires a YYYY-MM start date. The content pack
    // intentionally supplies VERIFY_START_DATE placeholders; store TBD instead of inventing
    // a date. The public page labels this as "Dates to confirm" and the admin form requires
    // a real date before that entry can be saved again.
    const hasRealDate = MONTH_PATTERN.test(String(entry.startDate || ''));
    const startDate = hasRealDate ? entry.startDate : 'TBD';
    if (!hasRealDate) datePlaceholders += 1;

    const result = await Experience.updateOne(
      { role: entry.role, company: entry.company },
      {
        $setOnInsert: {
          role: entry.role,
          company: entry.company,
          employmentType: entry.employmentType || '',
          location: entry.location || '',
          startDate,
          endDate: entry.current ? '' : entry.endDate || '',
          current: Boolean(entry.current),
          description: entry.description || '',
          highlights: Array.isArray(entry.highlights) ? entry.highlights : [],
          technologies: Array.isArray(entry.technologies) ? entry.technologies : [],
          order: entry.order ?? index,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount) inserted += 1;
  }

  return { total: entries.length, inserted, datePlaceholders };
}

async function seedPosts() {
  const posts = Array.isArray(pack.posts) ? pack.posts : [];
  let inserted = 0;

  for (let index = 0; index < posts.length; index += 1) {
    const post = posts[index];
    const result = await Post.updateOne(
      { slug: post.slug },
      {
        $setOnInsert: {
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt || '',
          content: post.content || '',
          coverImage: post.coverImage || '',
          category: post.category || '',
          tags: Array.isArray(post.tags) ? post.tags : [],
          seoTitle: post.seoTitle || '',
          seoDescription: post.seoDescription || '',
          readingTime: post.readingTime || readingTime(post.content),
          published: false,
          views: 0,
          order: post.order ?? index,
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount) inserted += 1;
  }

  return { total: posts.length, inserted };
}

async function run() {
  await connectDb();

  try {
    const settings = await seedSettings();
    const skills = await seedSkills();
    const projects = await seedProjects();
    const experience = await seedExperience();
    const posts = await seedPosts();
    const sampleTestimonials = Array.isArray(pack.testimonials_sample_only)
      ? pack.testimonials_sample_only.length
      : 0;

    console.log('Content pack seeded successfully.');
    console.log(`  Settings: ${settings.populated} field(s) populated, ${settings.preserved} existing value(s) kept.`);
    console.log(`  Skills: ${skills.inserted} inserted, ${skills.total - skills.inserted} already present.`);
    console.log(`  Projects: ${projects.inserted} inserted, ${projects.total - projects.inserted} already present.`);
    console.log(
      `  Experience: ${experience.inserted} inserted, ${experience.total - experience.inserted} already present.` +
        (experience.datePlaceholders
          ? ` ${experience.datePlaceholders} start date(s) still need confirmation in the admin panel.`
          : '')
    );
    console.log(`  Blog drafts: ${posts.inserted} inserted, ${posts.total - posts.inserted} already present (all unpublished).`);
    console.log(
      `  Testimonials: ${sampleTestimonials} sample quote(s) skipped; publish only real, approved testimonials ` +
        `(current public count: ${await Testimonial.countDocuments({ published: { $ne: false } })}).`
    );
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});
