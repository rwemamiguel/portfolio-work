// The site calls "/api/..." on its own address by default:
// - in development Vite forwards /api to http://localhost:4000 (see vite.config.js)
// - in production Vercel/Netlify forward /api to your backend (see vercel.json / public/_redirects)
// Set VITE_API_URL only when the API lives on a different origin.
import { normalizeSettings } from '../lib/brand.js';

export const API_URL = import.meta.env.VITE_API_URL || '';

// Token-based CSRF protection (double-submit cookie). The server sets a readable
// csrf_token cookie at login; every state-changing request must echo it in this header.
let csrfFallback = '';

export function setCsrfToken(token) {
  csrfFallback = typeof token === 'string' ? token : '';
  if (!token && typeof document !== 'undefined') {
    try {
      document.cookie = 'csrf_token=; Max-Age=0; path=/';
    } catch (err) {
      /* cookies blocked */
    }
  }
}

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  try {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  } catch (err) {
    return '';
  }
}

function csrfToken() {
  return readCookie('csrf_token') || csrfFallback;
}

export function buildQuery(params) {
  if (!params) return '';
  const parts = [];
  Object.keys(params).forEach(function (key) {
    const value = params[key];
    if (value === undefined || value === null || value === '') return;
    parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
  });
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const hasBody = options.body !== undefined;
  const headers = { ...(options.headers || {}) };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const token = csrfToken();
    if (token) headers['x-csrf-token'] = token;
  }

  let body;
  if (hasBody) {
    if (typeof FormData !== 'undefined' && options.body instanceof FormData) {
      body = options.body; // the browser sets the multipart Content-Type itself
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }
  }

  const response = await fetch(API_URL + path, {
    method: method,
    credentials: 'include', // sends the HTTP-only admin cookie / signed visitor cookie
    headers: headers,
    body: body,
    keepalive: Boolean(options.keepalive),
  });

  const data = await response.json().catch(function () {
    return {};
  });

  if (!response.ok) {
    const error = new Error(data.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.data = data;
    if (response.status === 401 && !path.startsWith('/api/auth/login')) {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('portfolio:unauthorized'));
      }
    }
    throw error;
  }
  return data;
}

function uploadFile(path, field, file) {
  const form = new FormData();
  form.append(field, file);
  return request(path, { method: 'POST', body: form });
}

// The same calls for every list-type resource (projects, skills, experience, posts, ...)
function resource(name) {
  const base = '/api/' + name;
  return {
    list: function () { return request(base); },
    // No params -> the full ordered array (used for lookups and reordering).
    // With params -> { items, total, page, pages, limit }.
    listAll: function (params) { return request(base + '/admin/all' + buildQuery(params)); },
    listPage: function (params) { return request(base + '/admin/all' + buildQuery(params)); },
    create: function (data) { return request(base, { method: 'POST', body: data }); },
    update: function (id, data) { return request(base + '/' + id, { method: 'PUT', body: data }); },
    remove: function (id) { return request(base + '/' + id, { method: 'DELETE' }); },
    reorder: function (ids) { return request(base + '/reorder', { method: 'PUT', body: { ids: ids } }); },
  };
}

const resources = {
  projects: resource('projects'),
  skills: resource('skills'),
  experience: resource('experience'),
  posts: resource('posts'),
  testimonials: resource('testimonials'),
  categories: resource('categories'),
};

export const api = {
  // ---- auth ----
  login: function (password) { return request('/api/auth/login', { method: 'POST', body: { password: password } }); },
  logout: function () { return request('/api/auth/logout', { method: 'POST', body: {} }); },
  me: function () { return request('/api/auth/me'); },
  socketToken: function () { return request('/api/auth/socket-token').then(function (data) { return data.token; }); },
  changePassword: function (currentPassword, newPassword) {
    return request('/api/auth/change-password', { method: 'POST', body: { currentPassword: currentPassword, newPassword: newPassword } });
  },

  // ---- public reads ----
  getSettings: function () { return request('/api/settings').then(normalizeSettings); },
  getProjects: resources.projects.list,
  getProject: function (slug) { return request('/api/projects/slug/' + encodeURIComponent(slug)); },
  getSkills: resources.skills.list,
  getExperience: resources.experience.list,
  getTestimonials: resources.testimonials.list,
  getPosts: resources.posts.list,
  getPost: function (slug) { return request('/api/posts/slug/' + encodeURIComponent(slug)); },
  getCategories: resources.categories.list,
  getGithub: function () { return request('/api/github'); },
  sendMessage: function (data) { return request('/api/messages', { method: 'POST', body: data }); },

  // ---- settings ----
  updateSettings: function (data) { return request('/api/settings', { method: 'PUT', body: data }).then(normalizeSettings); },

  // ---- resources (admin CRUD) ----
  resources: resources,

  // ---- contact inbox (admin; appointments live in their own API below) ----
  messages: {
    list: function (params) { return request('/api/messages' + buildQuery(params)); },
    get: function (id) { return request('/api/messages/' + id); },
    setRead: function (id, read) { return request('/api/messages/' + id, { method: 'PATCH', body: { read: read } }); },
    setStatus: function (id, status) { return request('/api/messages/' + id, { method: 'PATCH', body: { status: status } }); },
    archive: function (id, archived) {
      return request('/api/messages/' + id + '/archive', { method: 'POST', body: { archived: archived !== false } });
    },
    retry: function (id) { return request('/api/messages/' + id + '/retry', { method: 'POST', body: {} }); },
    reply: function (id, data) { return request('/api/messages/' + id + '/reply', { method: 'POST', body: data }); },
    remove: function (id) { return request('/api/messages/' + id, { method: 'DELETE' }); },
    unreadCount: function () { return request('/api/messages/unread-count'); },
  },

  // ---- appointments (verified Cal.com webhooks feed this) ----
  appointments: {
    list: function (params) { return request('/api/appointments' + buildQuery(params)); },
    upcoming: function (limit) { return request('/api/appointments/upcoming' + buildQuery({ limit: limit || 5 })); },
    get: function (id) { return request('/api/appointments/' + id); },
    updateNote: function (id, internalNote) {
      return request('/api/appointments/' + id, { method: 'PATCH', body: { internalNote: internalNote || '' } });
    },
  },

  // ---- live chat (admin REST) ----
  chats: {
    list: function (params) { return request('/api/chats' + buildQuery(params)); },
    get: function (id) { return request('/api/chats/' + id); },
    update: function (id, patch) { return request('/api/chats/' + id, { method: 'PATCH', body: patch }); },
    markRead: function (id) { return request('/api/chats/' + id + '/read', { method: 'POST', body: {} }); },
    remove: function (id) { return request('/api/chats/' + id, { method: 'DELETE' }); },
    unreadCount: function () { return request('/api/chats/unread-count'); },
  },

  // ---- dashboard notifications ----
  notifications: {
    list: function (params) { return request('/api/notifications' + buildQuery(params)); },
    unreadCount: function () { return request('/api/notifications/unread-count'); },
    readAll: function () { return request('/api/notifications/read-all', { method: 'POST', body: {} }); },
    setRead: function (id, read) { return request('/api/notifications/' + id, { method: 'PATCH', body: { read: read } }); },
    remove: function (id) { return request('/api/notifications/' + id, { method: 'DELETE' }); },
  },

  // ---- uploads / media library / resume ----
  uploadImage: function (file) { return uploadFile('/api/upload', 'image', file); },
  listMedia: function (params) { return request('/api/upload/media' + buildQuery(params)); },
  deleteMedia: function (id) { return request('/api/upload/media/' + id, { method: 'DELETE' }); },
  uploadResume: function (file) { return uploadFile('/api/resume/upload', 'resume', file); },
  resetResume: function () { return request('/api/resume/upload', { method: 'DELETE' }); },

  // ---- analytics ----
  analyticsSession: function () { return request('/api/analytics/session'); },
  analyticsSummary: function (params) { return request('/api/analytics/summary' + buildQuery(params)); },
};
