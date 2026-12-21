import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import settingsRoutes from './routes/settings.js';
import projectsRoutes from './routes/projects.js';
import skillsRoutes from './routes/skills.js';
import experienceRoutes from './routes/experience.js';
import postsRoutes from './routes/posts.js';
import categoriesRoutes from './routes/categories.js';
import testimonialsRoutes from './routes/testimonials.js';
import messagesRoutes from './routes/messages.js';
import uploadRoutes from './routes/upload.js';
import githubRoutes from './routes/github.js';
import resumeRoutes from './routes/resume.js';
import chatRoutes from './routes/chats.js';
import analyticsRoutes from './routes/analytics.js';
import appointmentsRoutes from './routes/appointments.js';
import notificationsRoutes from './routes/notifications.js';
import calWebhookRoutes from './routes/webhooks-cal.js';
import resendWebhookRoutes from './routes/webhooks-resend.js';
import seoRoutes from './routes/seo.js';
import { allowedOrigins } from './lib/origins.js';
import { isProduction } from './config/env.js';
import { requestContext, requireTrustedOrigin, sanitizeRequestKeys } from './middleware/security.js';
import logger from './lib/logger.js';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '../uploads');

// Render (and most hosts) put a proxy in front of the app; this lets
// Express see the visitor's real IP, which the rate limiters need.
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: false, // this service only returns JSON, PDFs and XML
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Only your frontend address(es) may call the API from a browser.
app.use(
  cors({
    origin: allowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Requested-With'],
    maxAge: 600,
  })
);

app.use(requestContext);

// Seed project images (and any future local uploads) are served from backend/uploads.
app.use(
  '/uploads',
  express.static(uploadsDir, {
    index: false,
    dotfiles: 'deny',
    maxAge: '7d',
  })
);

// Webhooks need the exact raw bytes for signature verification, so they are mounted
// before the JSON body parser. They are authenticated by their provider signatures.
app.use('/api/webhooks/cal', express.raw({ type: '*/*', limit: '256kb' }), calWebhookRoutes);
app.use('/api/webhooks/resend', express.raw({ type: '*/*', limit: '256kb' }), resendWebhookRoutes);

// 300 kB covers the largest legitimate admin payload (blog content). Uploads use multipart.
app.use(express.json({ limit: '300kb' }));
app.use(cookieParser());

// Reject NoSQL operator keys such as {"$gt": ""} anywhere in structured input.
app.use('/api', sanitizeRequestKeys);
// Blocks cross-site state-changing requests even if a browser misbehaves with cookies.
app.use('/api', requireTrustedOrigin);

// Broad outer guard for every API route (webhooks already responded above).
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 900,
  standardHeaders: true,
  legacyHeaders: false,
  skip: function (req) {
    return req.path === '/health';
  },
  message: { error: 'Too many requests. Please try again shortly.' },
});
app.use('/api', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/skills', skillsRoutes);
app.use('/api/experience', experienceRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/testimonials', testimonialsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/notifications', notificationsRoutes);

app.use('/', seoRoutes);

app.get('/api/health', function (req, res) {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Unknown API paths get JSON, not an HTML page.
app.use('/api', function (req, res) {
  res.status(404).json({ error: 'Not found.' });
});

// One place that turns errors into safe JSON. Stack traces and driver details never leave the server.
app.use(function (err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'The file is too large. Maximum size is 5 MB.' });
  }
  if (err && err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Unexpected file field.' });
  }
  if (err && (err.name === 'MulterError' || err.type === 'entity.parse.failed')) {
    return res.status(400).json({ error: 'The upload could not be processed.' });
  }
  if (err && err.code === 'ERR_ERL_KEY_GEN_IPV6') {
    return res.status(500).json({ error: 'Server configuration error.' });
  }
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    return res.status(400).json({ error: first && first.message ? first.message : 'Please check the submitted fields.' });
  }
  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid id or value.' });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'That value is already in use. It must be unique.' });
  }
  if (err && err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  logger.error('Unhandled request error', {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl.split('?')[0],
    error: err && err.message,
    stack: isProduction() ? undefined : err && err.stack,
  });
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

export default app;
