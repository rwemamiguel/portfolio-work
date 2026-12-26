import { z } from 'zod';
import { SKILL_CATEGORIES } from '../models/Skill.js';
import { SECTION_KEYS } from '../models/Settings.js';

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(function (value) {
    if (value === '') return true;
    return /^https?:\/\/[^\s]+$/i.test(value);
  }, 'Enter a valid http(s) URL.');

const assetUrl = z
  .string()
  .trim()
  .max(800)
  .refine(function (value) {
    if (value === '') return true;
    return /^(https?:\/\/|\/)[^\s]+$/i.test(value);
  }, 'Enter a valid http(s) URL or a path starting with /.');

const stringArray = (maxItems, maxLength) => z.array(z.string().trim().max(maxLength)).max(maxItems);

const slugField = z
  .string()
  .trim()
  .max(180)
  .refine(function (value) {
    return value === '' || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  }, 'Slug may only contain lowercase letters, numbers and single hyphens.');

const monthField = z
  .string()
  .trim()
  .refine(function (value) {
    return value === '' || /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  }, 'Use YYYY-MM.');

export const projectSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(140),
  slug: slugField.optional(),
  description: z.string().trim().min(1, 'Description is required.').max(500),
  detailedDescription: z.string().trim().max(6000).optional(),
  category: z.string().trim().max(60).optional(),
  role: z.string().trim().max(100).optional(),
  technologies: stringArray(40, 60).optional(),
  problemStatement: z.string().trim().max(3000).optional(),
  technicalSolution: z.string().trim().max(4000).optional(),
  architecture: z.string().trim().max(4000).optional(),
  keyFeatures: stringArray(30, 200).optional(),
  challenges: stringArray(30, 300).optional(),
  liveUrl: httpUrl.optional(),
  githubUrl: httpUrl.optional(),
  imageUrl: assetUrl.optional(),
  gallery: stringArray(20, 800).optional(),
  metrics: z
    .array(z.object({ label: z.string().trim().max(80), value: z.string().trim().max(80) }))
    .max(12)
    .optional(),
  featured: z.boolean().optional(),
  published: z.boolean().optional(),
  skills: z
    .array(z.string().regex(/^[a-f\d]{24}$/i, 'Invalid skill id.'))
    .max(40)
    .optional(),
  order: z.number().optional(),
});

export const skillSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  category: z.enum(SKILL_CATEGORIES),
  icon: z.string().trim().max(60).optional(),
  proficiency: z.number().min(0).max(100).optional(),
  yearsExperience: z.number().min(0).max(60).nullable().optional(),
  featured: z.boolean().optional(),
  order: z.number().optional(),
});

export const experienceSchema = z.object({
  role: z.string().trim().min(1, 'Role is required.').max(120),
  company: z.string().trim().min(1, 'Company is required.').max(140),
  employmentType: z.string().trim().max(60).optional(),
  location: z.string().trim().max(120).optional(),
  startDate: monthField.refine((value) => value !== '', 'Start date is required.'),
  endDate: z.union([z.literal(''), monthField]).optional(),
  current: z.boolean().optional(),
  description: z.string().trim().max(3000).optional(),
  highlights: stringArray(30, 300).optional(),
  technologies: stringArray(30, 60).optional(),
  order: z.number().optional(),
});

export const postSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(180),
  slug: slugField.optional(),
  excerpt: z.string().trim().max(500).optional(),
  content: z.string().max(100000).optional(),
  coverImage: assetUrl.optional(),
  category: z.string().trim().max(60).optional(),
  tags: stringArray(15, 40).optional(),
  seoTitle: z.string().trim().max(180).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  readingTime: z.number().min(1).max(240).nullable().optional(),
  published: z.boolean().optional(),
  publishedAt: z.string().datetime().nullable().optional(),
  order: z.number().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(60),
  slug: slugField.optional(),
  description: z.string().trim().max(240).optional(),
  order: z.number().optional(),
});

export const testimonialSchema = z.object({
  quote: z.string().trim().min(1, 'Quote is required.').max(2000),
  authorName: z.string().trim().min(1, 'Author name is required.').max(100),
  authorRole: z.string().trim().max(120).optional(),
  published: z.boolean().optional(),
  order: z.number().optional(),
});

export const settingsUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().max(140).optional(),
  tagline: z.string().trim().max(600).optional(),
  heroIntro: z.string().trim().max(1000).optional(),
  engineeringFocus: z.string().trim().max(600).optional(),
  bio: z.string().trim().max(6000).optional(),
  strengths: stringArray(12, 160).optional(),
  engineeringPhilosophy: z.string().trim().max(3000).optional(),
  approach: z.string().trim().max(3000).optional(),
  values: stringArray(12, 160).optional(),
  interests: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(160).optional(),
  email: z.union([z.literal(''), z.string().trim().email().max(200)]).optional(),
  phone: z.string().trim().max(60).optional(),
  githubUrl: httpUrl.optional(),
  githubUsername: z.string().trim().max(80).optional(),
  linkedinUrl: httpUrl.optional(),
  discordUrl: httpUrl.optional(),
  twitterUrl: httpUrl.optional(),
  instagramUrl: httpUrl.optional(),
  calendarUrl: z.string().trim().max(200).optional(),
  photoUrl: assetUrl.optional(),
  resumeUrl: assetUrl.optional(),
  githubFeaturedRepos: stringArray(12, 100).optional(),
  status: z.enum(['available', 'coding', 'busy', 'offline']).optional(),
  statusText: z.string().trim().max(120).optional(),
  projectsIntro: z.string().trim().max(1000).optional(),
  blogIntro: z.string().trim().max(1000).optional(),
  contactIntro: z.string().trim().max(1000).optional(),
  sections: z.record(z.string(), z.boolean()).optional(),
  sectionOrder: z
    .array(z.enum(SECTION_KEYS))
    .max(SECTION_KEYS.length)
    .optional(),
  seoTitle: z.string().trim().max(200).optional(),
  seoDescription: z.string().trim().max(400).optional(),
  seoImage: assetUrl.optional(),
  acknowledgementsEnabled: z.boolean().optional(),
});

const noControlChars = /[\u0000-\u001f\u007f]/;
function singleLine(value) {
  return !noControlChars.test(value);
}

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(100)
    .refine(singleLine, 'Name cannot contain line breaks or control characters.'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(200),
  subject: z
    .string()
    .trim()
    .max(200)
    .refine(singleLine, 'Subject cannot contain line breaks or control characters.')
    .optional(),
  message: z.string().trim().min(1, 'Message is required.').max(5000),
  website: z.string().max(200).optional(), // honeypot
  turnstileToken: z.string().max(4096).optional(),
  pageUrl: z.string().max(300).optional(),
});

export const messagePatchSchema = z.object({
  read: z.boolean().optional(),
  status: z.enum(['new', 'read', 'archived']).optional(),
});

export const messageReplySchema = z.object({
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().min(1, 'Reply body is required.').max(10000),
});

export const appointmentPatchSchema = z.object({
  internalNote: z.string().max(2000).optional(),
});

export const chatPatchSchema = z.object({
  status: z.enum(['open', 'closed']).optional(),
  unreadByAdmin: z.boolean().optional(),
});

export const analyticsEventSchema = z.object({
  type: z.enum(['pageview', 'click', 'project_view', 'project_click', 'github_click', 'resume_download', 'blog_view', 'booking_click', 'external_click']),
  path: z.string().max(200).optional(),
  label: z.string().max(160).optional(),
  projectId: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal('')),
  postId: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal('')),
});

export const loginSchema = z.object({
  password: z.string().min(1, 'Password is required.').max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(200),
  newPassword: z.string().min(10, 'New password must be at least 10 characters.').max(200),
});

export function formatZodError(error) {
  if (!error || !error.issues) return 'Invalid request data.';
  return error.issues
    .map(function (issue) {
      return issue.message;
    })
    .slice(0, 3)
    .join(' ');
}

// partial schema for updates (keeps validation rules, makes every field optional)
export function partial(schema) {
  return schema.partial();
}
