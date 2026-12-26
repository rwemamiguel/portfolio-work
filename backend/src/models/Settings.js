import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

const SECTION_KEYS = ['hero', 'about', 'skills', 'projects', 'experience', 'github', 'testimonials', 'blog', 'contact'];

// A single document holds everything that is "about the site" rather than a list item.
const settingsSchema = new mongoose.Schema(
  {
    singleton: { type: String, default: 'main', unique: true }, // guarantees only one settings document

    // Identity
    fullName: { type: String, default: 'Miguel Rwema' },
    title: { type: String, default: 'Software Engineer' },
    tagline: { type: String, default: 'Aspiring full-stack developer, focused on backend development with JavaScript.' },
    heroIntro: { type: String, default: '' },
    engineeringFocus: { type: String, default: '' },
    bio: {
      type: String,
      default:
        'Software development student building practical, full-stack web applications with JavaScript, React, Node.js and Express. Comfortable across the stack, with a particular interest in backend work.',
    },
    strengths: {
      type: [String],
      default: ['Full-stack web development', 'Software architecture & design', 'Backend systems in JavaScript'],
    },
    engineeringPhilosophy: { type: String, default: '' },
    approach: { type: String, default: '' }, // problem-solving approach
    values: { type: [String], default: [] }, // professional values
    interests: { type: String, default: 'AI and machine learning, cloud computing, and hosting ICT seminars.' },
    location: { type: String, default: 'Kigali, Rwanda' },

    // Contact & links
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    githubUrl: { type: String, default: '' },
    githubUsername: { type: String, default: '' },
    linkedinUrl: { type: String, default: '' },
    discordUrl: { type: String, default: '' },
    twitterUrl: { type: String, default: '' },
    instagramUrl: { type: String, default: '' },
    calendarUrl: { type: String, default: '' }, // Cal.com slug such as "username/intro-call"
    photoUrl: { type: String, default: '/images/profile.jpg' },
    resumeUrl: { type: String, default: '' }, // optional uploaded PDF; empty = generated from database
    githubFeaturedRepos: { type: [String], default: [] },

    // Availability badge on the public site
    status: { type: String, enum: ['available', 'coding', 'busy', 'offline'], default: 'available' },
    statusText: { type: String, default: '' },

    // Public section copy
    projectsIntro: { type: String, default: '' },
    blogIntro: { type: String, default: '' },
    contactIntro: { type: String, default: '' },

    // Homepage composition
    sections: {
      hero: { type: Boolean, default: true },
      about: { type: Boolean, default: true },
      skills: { type: Boolean, default: true },
      projects: { type: Boolean, default: true },
      experience: { type: Boolean, default: true },
      github: { type: Boolean, default: true },
      testimonials: { type: Boolean, default: true },
      blog: { type: Boolean, default: true },
      contact: { type: Boolean, default: true },
    },
    sectionOrder: { type: [String], default: SECTION_KEYS },

    // SEO defaults
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
    seoImage: { type: String, default: '' },

    // Optional automatic acknowledgement to the visitor (only when email is configured)
    acknowledgementsEnabled: { type: Boolean, default: false },

    // The official near-black + acid-lime dark identity is fixed; kept so older clients reading
    // the field still see a consistent value. The API never lets this be changed.
    theme: {
      accent: { type: String, default: '#C6F432' },
      mode: { type: String, enum: ['dark'], default: 'dark' },
    },
  },
  { timestamps: true }
);
cleanJson(settingsSchema);

export { SECTION_KEYS };

// Returns the one settings document, creating it with defaults the first time.
settingsSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ singleton: 'main' });
  if (!doc) {
    try {
      doc = await this.create({ singleton: 'main' });
    } catch (err) {
      if (err.code === 11000) doc = await this.findOne({ singleton: 'main' }); // two requests raced
      else throw err;
    }
  }
  // One-time identity correction for databases seeded with the old word order.
  let changed = false;
  if (doc && /^rwema\s+miguel$/i.test(String(doc.fullName || '').trim())) {
    doc.fullName = 'Miguel Rwema';
    changed = true;
  }
  // Normalise the legacy teal/light theme value returned by older databases.
  if (doc && (!doc.theme || doc.theme.accent !== '#C6F432' || doc.theme.mode !== 'dark')) {
    doc.theme = { accent: '#C6F432', mode: 'dark' };
    changed = true;
  }
  if (changed) await doc.save();
  return doc;
};

export default mongoose.model('Settings', settingsSchema);
