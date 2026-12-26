import { api } from '../api/client.js';
import { formatMonth, formatDate } from '../lib/format.js';

// Each entry describes one admin screen: which API it talks to, what the form looks like,
// and how each row in the list is written. To add a new list-type screen, add an entry here.

export const SKILL_CATEGORIES = [
  'Languages',
  'Frontend',
  'Backend',
  'Databases',
  'DevOps',
  'Cloud',
  'Mobile',
  'Tools',
  'Other',
  // Legacy category names kept by the backend so imported skills stay valid.
  'Backend & Databases',
  'Cloud & DevOps',
];

export const SECTION_OPTIONS = [
  { value: 'hero', label: 'Hero (intro)' },
  { value: 'about', label: 'About' },
  { value: 'skills', label: 'Skills' },
  { value: 'projects', label: 'Projects' },
  { value: 'experience', label: 'Experience' },
  { value: 'github', label: 'GitHub activity' },
  { value: 'testimonials', label: 'Testimonials' },
  { value: 'blog', label: 'Blog preview' },
  { value: 'contact', label: 'Contact' },
];

export const RESOURCES = {
  projects: {
    title: 'Projects',
    singular: 'project',
    api: api.resources.projects,
    needs: ['skills'],
    reorderable: true,
    rowTitle: function (item) { return item.title; },
    rowSubtitle: function (item) {
      return [
        item.slug,
        item.published === false ? 'draft' : 'published',
        item.featured ? 'featured' : '',
        (item.skills || []).length + ' skills',
      ].filter(Boolean).join(' · ');
    },
    copy: function (item) {
      return {
        title: item.title + ' (copy)',
        slug: item.slug + '-copy-' + Date.now(),
        description: item.description,
        category: item.category || '',
        role: item.role || '',
        technologies: item.technologies || [],
        detailedDescription: item.detailedDescription || '',
        problemStatement: item.problemStatement || '',
        technicalSolution: item.technicalSolution || '',
        architecture: item.architecture || '',
        keyFeatures: item.keyFeatures || [],
        challenges: item.challenges || [],
        liveUrl: item.liveUrl || '',
        githubUrl: item.githubUrl || '',
        imageUrl: item.imageUrl || '',
        metrics: item.metrics || [],
        skills: (item.skills || []).map(function (s) { return s.id || s; }),
        featured: false,
        published: false,
      };
    },
    fields: [
      { name: 'title', label: 'Project name', type: 'text', required: true },
      { name: 'slug', label: 'Slug', type: 'text', half: true, hint: 'Leave empty to build it from the name.' },
      { name: 'category', label: 'Category', type: 'text', half: true, placeholder: 'Web app, API, CLI...' },
      { name: 'role', label: 'Your role', type: 'text', half: true },
      { name: 'description', label: 'Short description', type: 'textarea', required: true, hint: 'Shown on the project card (up to 500 characters).' },
      { name: 'detailedDescription', label: 'Case study overview', type: 'textarea' },
      { name: 'problemStatement', label: 'Problem', type: 'textarea' },
      { name: 'technicalSolution', label: 'Technical solution', type: 'textarea' },
      { name: 'architecture', label: 'Architecture', type: 'textarea' },
      { name: 'keyFeatures', label: 'Key features', type: 'lines', hint: 'One feature per line.' },
      { name: 'challenges', label: 'Challenges & lessons', type: 'lines', hint: 'One per line.' },
      { name: 'technologies', label: 'Technologies', type: 'tags', hint: 'Comma separated.' },
      { name: 'imageUrl', label: 'Project image', type: 'image' },
      { name: 'liveUrl', label: 'Live demo URL', type: 'url', half: true },
      { name: 'githubUrl', label: 'GitHub URL', type: 'url', half: true },
      { name: 'metrics', label: 'Impact metrics', type: 'metrics' },
      { name: 'skills', label: 'Skills used', type: 'skills' },
      { name: 'featured', label: 'Featured', type: 'checkbox', checkboxLabel: 'Show as a featured project' },
      { name: 'published', label: 'Visibility', type: 'checkbox', default: true, checkboxLabel: 'Published (visible on the site)' },
    ],
  },

  skills: {
    title: 'Skills',
    singular: 'skill',
    api: api.resources.skills,
    reorderable: true,
    rowTitle: function (item) { return item.name; },
    rowSubtitle: function (item) {
      return [item.category, item.proficiency + '%', item.featured ? 'featured' : ''].filter(Boolean).join(' · ');
    },
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, half: true },
      { name: 'category', label: 'Category', type: 'select', half: true, options: SKILL_CATEGORIES },
      { name: 'proficiency', label: 'Proficiency', type: 'range' },
      { name: 'icon', label: 'Icon name (optional)', type: 'text', half: true, placeholder: 'e.g. Database' },
      { name: 'yearsExperience', label: 'Years of experience (optional)', type: 'number', half: true, placeholder: 'e.g. 2' },
      { name: 'featured', label: 'Featured', type: 'checkbox', checkboxLabel: 'Highlight this skill' },
    ],
  },

  experience: {
    title: 'Experience',
    singular: 'experience entry',
    api: api.resources.experience,
    reorderable: true,
    rowTitle: function (item) { return item.role + ' at ' + item.company; },
    rowSubtitle: function (item) {
      const end = item.current ? 'Present' : formatMonth(item.endDate);
      return formatMonth(item.startDate) + (end ? ' - ' + end : '');
    },
    fields: [
      { name: 'role', label: 'Role', type: 'text', required: true, half: true },
      { name: 'company', label: 'Company / organisation', type: 'text', required: true, half: true },
      { name: 'employmentType', label: 'Employment type', type: 'text', half: true, placeholder: 'Full-time, Internship...' },
      { name: 'location', label: 'Location', type: 'text', half: true },
      { name: 'current', label: 'Current role', type: 'checkbox', half: true, checkboxLabel: 'I still work here' },
      { name: 'startDate', label: 'Start', type: 'month', required: true, half: true, hint: 'YYYY-MM. Entries marked "Dates to confirm" need a verified start date before saving.' },
      { name: 'endDate', label: 'End', type: 'month', half: true, hideWhen: function (form) { return Boolean(form.current); } },
      { name: 'description', label: 'Summary', type: 'textarea' },
      { name: 'highlights', label: 'Highlights', type: 'lines', hint: 'One achievement per line.' },
      { name: 'technologies', label: 'Technologies', type: 'tags', hint: 'Comma separated.' },
    ],
  },

  posts: {
    title: 'Blog',
    singular: 'post',
    api: api.resources.posts,
    reorderable: false,
    rowTitle: function (item) { return item.title; },
    rowSubtitle: function (item) {
      return (item.published ? 'published ' + formatDate(item.publishedAt) : 'draft') + (item.category ? ' · ' + item.category : '');
    },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'slug', label: 'Slug', type: 'text', half: true, hint: 'Leave empty to build it from the title.' },
      { name: 'category', label: 'Category', type: 'text', half: true, placeholder: 'Engineering, Notes...' },
      { name: 'tags', label: 'Tags', type: 'tags', half: true, hint: 'Comma separated.' },
      { name: 'readingTime', label: 'Reading time (minutes)', type: 'number', half: true, placeholder: 'e.g. 5' },
      { name: 'excerpt', label: 'Short summary', type: 'textarea', hint: 'Shown in lists and used as the default search-engine description.' },
      { name: 'coverImage', label: 'Cover image', type: 'image' },
      { name: 'content', label: 'Content', type: 'tall', hint: 'Markdown: ## headings, - lists, > quotes, ``` code blocks, **bold**, [links](https://...).' },
      { name: 'seoTitle', label: 'SEO title (optional)', type: 'text', half: true, hint: 'Defaults to the post title.' },
      { name: 'seoDescription', label: 'SEO description (optional)', type: 'text', half: true, hint: 'Defaults to the short summary.' },
      { name: 'published', label: 'Status', type: 'checkbox', checkboxLabel: 'Published (visible on the site)' },
    ],
  },

  testimonials: {
    title: 'Testimonials',
    singular: 'testimonial',
    api: api.resources.testimonials,
    reorderable: true,
    rowTitle: function (item) { return '"' + item.quote + '"'; },
    rowSubtitle: function (item) {
      return item.authorName + (item.authorRole ? ' · ' + item.authorRole : '') + (item.published === false ? ' · hidden' : '');
    },
    fields: [
      { name: 'quote', label: 'Quote', type: 'textarea', required: true },
      { name: 'authorName', label: 'Author name', type: 'text', required: true, half: true },
      { name: 'authorRole', label: 'Author role', type: 'text', half: true },
      { name: 'published', label: 'Visibility', type: 'checkbox', default: true, checkboxLabel: 'Published (visible on the site)' },
    ],
  },
};

// The Settings screen is one big form instead of a list. The palette is fixed
// (near-black + acid lime, dark only) so there are no theme fields here.
export const SETTINGS_FIELDS = [
  { type: 'heading', label: 'Live status' },
  {
    name: 'status', label: 'Status badge', type: 'select', half: true,
    options: [
      { value: 'available', label: 'Available for work' },
      { value: 'coding', label: 'Coding right now' },
      { value: 'busy', label: 'Busy' },
      { value: 'offline', label: 'Offline' },
    ],
  },
  { name: 'statusText', label: 'Custom wording (optional)', type: 'text', half: true, hint: 'Replaces the badge text, e.g. "Building a chat app".' },

  { type: 'heading', label: 'Profile' },
  { name: 'photoUrl', label: 'Profile photo', type: 'image' },
  { name: 'fullName', label: 'Full name', type: 'text', half: true, required: true },
  { name: 'title', label: 'Professional title', type: 'text', half: true, placeholder: 'Software Engineer' },
  { name: 'tagline', label: 'Tagline', type: 'text', hint: 'Shown in the hero and the footer.' },
  { name: 'heroIntro', label: 'Hero intro (optional)', type: 'textarea', hint: 'A short line under the tagline on the home page.' },
  { name: 'engineeringFocus', label: 'Engineering focus (optional)', type: 'textarea' },
  { name: 'bio', label: 'Bio', type: 'textarea' },
  { name: 'strengths', label: 'Strengths', type: 'lines', hint: 'One per line.' },
  { name: 'engineeringPhilosophy', label: 'Engineering philosophy (optional)', type: 'textarea' },
  { name: 'approach', label: 'Problem-solving approach (optional)', type: 'textarea' },
  { name: 'values', label: 'Professional values (optional)', type: 'lines', hint: 'One per line.' },
  { name: 'interests', label: 'Interests', type: 'text' },

  { type: 'heading', label: 'Contact and links' },
  { name: 'email', label: 'Public email', type: 'text', half: true },
  { name: 'phone', label: 'Phone (shown on the PDF resume)', type: 'text', half: true },
  { name: 'githubUrl', label: 'GitHub URL', type: 'url', half: true },
  { name: 'githubUsername', label: 'GitHub username (optional)', type: 'text', half: true, hint: 'Only needed if it cannot be read from the URL.' },
  { name: 'githubFeaturedRepos', label: 'Featured GitHub repositories', type: 'tags', hint: 'Repository names to show first (comma separated).' },
  { name: 'linkedinUrl', label: 'LinkedIn URL', type: 'url', half: true },
  { name: 'twitterUrl', label: 'X / Twitter URL', type: 'url', half: true },
  { name: 'instagramUrl', label: 'Instagram URL', type: 'url', half: true },
  { name: 'discordUrl', label: 'Discord URL', type: 'url', half: true },
  { name: 'calendarUrl', label: 'Cal.com link', type: 'text', half: true, hint: 'Just the part after cal.com/, e.g. yourname/intro-call.' },

  { type: 'heading', label: 'Homepage sections' },
  {
    name: 'sections', label: 'Visible sections', type: 'checkboxes', options: SECTION_OPTIONS,
    hint: 'Unticked sections are removed from the public home page and the navigation. Sections with no content are hidden automatically.',
  },
  {
    name: 'sectionOrder', label: 'Section order', type: 'order', options: SECTION_OPTIONS,
    hint: 'Use the arrows to change the order sections appear in on the home page.',
  },

  { type: 'heading', label: 'Section copy' },
  { name: 'projectsIntro', label: 'Projects intro (optional)', type: 'textarea' },
  { name: 'blogIntro', label: 'Blog intro (optional)', type: 'textarea' },
  { name: 'contactIntro', label: 'Contact intro (optional)', type: 'textarea' },

  { type: 'heading', label: 'Search & social previews (SEO)' },
  { name: 'seoTitle', label: 'SEO title (optional)', type: 'text', hint: 'Defaults to "Full name | Professional title".' },
  { name: 'seoDescription', label: 'SEO description (optional)', type: 'textarea', hint: 'Defaults to the tagline.' },
  { name: 'seoImage', label: 'Social preview image (optional)', type: 'image', hint: 'Defaults to the profile photo.' },

  { type: 'heading', label: 'Contact form emails' },
  {
    name: 'acknowledgementsEnabled', label: 'Acknowledgements', type: 'checkbox',
    checkboxLabel: 'Send visitors an automatic acknowledgement email after they submit the contact form',
  },
];
