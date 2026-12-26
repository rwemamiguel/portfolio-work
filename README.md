# Software Engineer Portfolio Platform

A production-oriented personal portfolio with a private admin CMS:

- **Public site** — Hero, About, Experience, Projects, Skills, GitHub activity, Testimonials, Blog, Contact, a booking modal, and a live chat widget.
- **Admin dashboard** (`/admin`) — 15 sections for content, inbox, appointments, live chat, analytics, notifications, media, resume, settings and account security.
- **Backend API** - Express 4 + Mongoose 9 + MongoDB, Zod validation, JWT cookie auth with CSRF protection, Resend or SMTP/Nodemailer email, verified webhooks from Resend and Cal.com, Cloudinary uploads, Socket.IO realtime, and privacy-friendly visitor analytics.

Visual identity is fixed to **near-black + acid lime, dark mode only**:

| Token | Value |
| --- | --- |
| Page background | `#08090C` |
| Surfaces | `#0D0E11` / `#111216` / `#1B1D23` |
| Primary accent (acid lime) | `#C6F432` |
| Dim accent | `#A3D11B` |
| Text / secondary / muted | `#F5F5F4` / `#9CA3AF` / `#6B7280` |
| Borders | `#23252B` |
| Success / warning / error | `#4ADE80` / `#FBBF24` / `#F87171` |

There is no light mode and no teal/mint palette. The theme is enforced by the backend (`PUT /api/settings` always stores `{ accent: '#C6F432', mode: 'dark' }`, and legacy documents are normalised when read). The generated resume PDF and notification emails use print/email-friendly greens derived from the accent.

---

## Verification status

Last verified on 2026-12-26 in this workspace:

| Check | Result |
| --- | --- |
| Backend integration tests (`cd backend && npm test`) | **129 tests, 129 pass, 0 fail** (~4–5 min in this workspace) |
| Backend dependency audit (`cd backend && npm audit`) | **0 vulnerabilities** |
| Frontend production build (`cd frontend && npm run build`) | **Passes** (Vite 8.4.4); one non-fatal warning that the lazy `AdminDashboard` chunk is >500 kB (charting library) |
| Frontend dependency audit (`cd frontend && npm audit`) | **0 vulnerabilities** |

What those checks **do not** prove:

- Automated backend tests run against an **in-memory MongoDB** and **mock/stub every external provider** (Resend, Turnstile, GitHub, Cloudinary). Real delivery through Resend, live Turnstile tokens, real Cal.com webhook deliveries, real Cloudinary uploads and real GitHub rate limits have **not** been exercised here — they require the credentials described below.
- No automated browser end-to-end test is included. Walk through the manual checklist in [§13](#13-testing) after configuring the integrations.

---

## Contents

1. [Features](#1-features)
2. [Tech stack](#2-tech-stack)
3. [Project structure](#3-project-structure)
4. [Local setup](#4-local-setup)
5. [Environment variables](#5-environment-variables)
6. [External integrations](#6-external-integrations)
   - [Email delivery (Resend or SMTP/Nodemailer)](#61-email-delivery-resend-or-smtpnodemailer)
   - [Cloudflare Turnstile](#62-cloudflare-turnstile)
   - [Cal.com embedding and webhooks](#63-calcom-embedding-and-webhooks)
   - [Cloudinary uploads](#64-cloudinary-uploads)
   - [GitHub activity](#65-github-activity)
7. [Contact form pipeline](#7-contact-form-pipeline)
8. [Visitor analytics](#8-visitor-analytics)
9. [Live chat and Socket.IO events](#9-live-chat-and-socketio-events)
10. [Admin dashboard](#10-admin-dashboard)
11. [Security](#11-security)
12. [SEO and performance](#12-seo-and-performance)
13. [Testing](#13-testing)
14. [Deployment](#14-deployment)
15. [Backups and maintenance](#15-backups-and-maintenance)
16. [API overview](#16-api-overview)
17. [Troubleshooting and known limits](#17-troubleshooting-and-known-limits)

---

## 1. Features

**Public site**

- All copy, links, section visibility and section order are edited from the dashboard — no code changes or redeploys needed.
- Resume is served at `/api/resume`: either the uploaded PDF or one generated live from database content with PDFKit. Add `?inline=1` to preview it in the browser instead of downloading.
- Booking button opens Cal.com's official embed in an in-page modal (dark theme, acid-lime brand colour).
- Blog with published/draft posts, categories, per-post slugs, reading pages, client-side search and tag filters, reading time, view counters, and an RSS 2.0 feed at `/rss.xml`.
- Contact form with server-side validation, honeypot, Cloudflare Turnstile, duplicate protection, rate limiting, and persistent email delivery tracking.
- Live chat widget: visitors can chat only while an admin dashboard is open and accepting chats. Conversations persist in MongoDB.
- Privacy-friendly analytics: anonymous signed visitor cookie, no raw IP addresses stored, TTL cleanup, aggregate reporting.

**Admin dashboard** (`/admin` login → `/admin/dashboard`)

- Content: Projects, Skills, Experience, Blog posts, Testimonials (create, edit, delete, reorder, duplicate where supported, show/hide).
- Contact Inbox: search, filter by status/email status, read, archive, retry failed delivery, reply by email, delete. Completely separate from Appointments.
- Appointments: read-only booking data from Cal.com webhooks (upcoming / past / all, calendar view, search, status filters, internal note).
- Live Chat: open/closed/archive conversations, reply in realtime, mark read/unread, delete, toggle "accepting chats".
- Visitor Analytics: date-range filters, overview cards, daily chart, top pages/projects/posts/clicks/sources/devices.
- Notifications: unread badge, inline dropdown, dedicated panel (mark read, mark all read, delete).
- Media Library: upload images to Cloudinary, search, copy URL, delete (guards the active resume file).
- Resume: upload a PDF resume or reset to the auto-generated PDF.
- Website Settings: profile, hero/about copy, social links, section order/visibility, SEO defaults, email acknowledgement toggle.
- Security & Account: change password (invalidates every other session) and session info. Logging out also revokes the session server-side and disconnects admin dashboard sockets.

**Backend**

- JWT admin auth in an HTTP-only cookie; double-submit + session-bound CSRF token for cookie-authenticated mutations; logout bumps `tokenVersion` and disconnects admin sockets.
- Helmet, CORS allowlist, trusted-origin check, NoSQL operator-key and excessive-depth payload rejection, body/file size limits, per-route rate limits, safe error responses.
- Delivery queue for email with idempotency keys, retry backoff and Resend webhook delivery tracking.
- Idempotent Cal.com and Resend webhook processing with raw-body signature verification; stored links are restricted to `http(s)`.
- Upload validation using MIME type, extension and magic bytes.
- Socket.IO with strict origin, token-purpose and room checks; presence paths are allowlisted, rate-limited, and each visitor is capped at 8 concurrent sockets.

## 2. Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 8 (`^8.4.4`), React Router 7 (`^7.18.8`, declarative API), Tailwind CSS 3 |
| Charts / dates / icons | Recharts 3, `date-fns` + `date-fns-tz`, `lucide-react` |
| Realtime client | `socket.io-client` 4 |
| Backend | Node.js ESM, Express 4, Mongoose 9, Socket.IO 4 |
| Validation | Zod 4 |
| Auth / security | `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser` |
| Email | Resend SDK or Nodemailer SMTP + Svix webhook verification (bundled with Resend) |
| Uploads / PDF | Cloudinary, `multer` (memory storage), `pdfkit` |
| Tests | `node:test`, `mongodb-memory-server`, `supertest`, `socket.io-client` |

Node.js requirement: **`^20.19.0` or `>=22.12.0`** (Vite 8 engine requirement). Verified on Node 24.

## 3. Project structure

```
portfolio-mongo/
├─ README.md
├─ backend/
│  ├─ .env.example            # every backend variable with safe placeholders
│  ├─ package.json            # start, dev, test, create-admin, seed-content, migrate, import-mysql, backup
│  ├─ src/
│  │  ├─ server.js            # env validation, DB, HTTP + Socket.IO, email retry worker (60 s)
│  │  ├─ app.js               # middleware order, route mounts, error handler
│  │  ├─ config/              # db, env helpers, cloudinary
│  │  ├─ models/              # Admin, Settings, Project, Skill, Experience, Post, PostCategory,
│  │  │                       # Testimonial, Message, EmailDelivery, Media, ChatSession,
│  │  │                       # Appointment, AnalyticsEvent, VisitorSession, WebhookEvent
│  │  ├─ routes/              # auth, settings, projects, skills, experience, posts, categories,
│  │  │                       # testimonials, messages, upload, resume, github, chats, analytics,
│  │  │                       # appointments, notifications, webhooks-cal, webhooks-resend, seo
│  │  ├─ middleware/          # auth/CSRF, security, visitor identity
│  │  ├─ lib/                 # mailer, tracking, analytics, realtime, notifications, webhooks,
│  │  │                       # turnstile, uploadValidation, cookies, crudRouter, origins, logger
│  │  ├─ validation/          # Zod schemas
│  │  ├─ sockets/             # Socket.IO handshake + visitor/admin events
│  │  ├─ data/                # portfolio-content.json imported by seedContent.js
│  │  ├─ scripts/             # createAdmin.js, seedContent.js, migrate.js, backup.js, importFromMySql.js
│  ├─ test/                   # 12 integration test files + helpers.js (129 tests)
│  └─ uploads/projects/       # bundled project cover images served at /uploads/projects/...
└─ frontend/
   ├─ .env.example
   ├─ vercel.json             # Vercel: /api, /uploads, /sitemap.xml, /robots.txt, /rss.xml rewrites + SPA fallback + security headers
   ├─ public/_headers         # Cloudflare Pages security headers (X-Frame-Options, CSP frame-ancestors, HSTS, ...)
   ├─ functions/              # Cloudflare Pages Functions: proxy /api, /uploads, sitemap.xml, robots.txt, rss.xml to Render
   ├─ vite.config.js          # dev proxy: /api, /uploads and /socket.io (ws) → http://localhost:4000
   └─ src/
      ├─ App.jsx              # lazy routes: /, /blog, /blog/:slug, /admin, /admin/dashboard, 404
      ├─ api/client.js        # endpoint map + CSRF header injection
      ├─ context/AuthContext.jsx
      ├─ lib/                 # theme, calEmbed, useSeo, visitor, track, socket, media, images, format
      ├─ components/          # public sections, Navbar, Footer, ChatWidget, LiveTracker, forms
      ├─ pages/               # PublicSite, BlogIndex, BlogPost
      └─ admin/               # AdminDashboard, AdminLogin, sidebar, panels, resource forms
```

## 4. Local setup

### Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` and npm.
- A MongoDB connection string — either a local MongoDB server or a free MongoDB Atlas cluster. Tests do **not** need this (they use an in-memory MongoDB).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env` and set at minimum:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/portfolio   # or your Atlas URI
JWT_SECRET=<at least 32 random characters>
ADMIN_PASSWORD=<at least 10 characters>            # first start only, see below
```

Generate a `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the first admin account — choose one of:

- Set `ADMIN_PASSWORD` (min 10 chars) in `.env` for the **first start on an empty database**. The server hashes it and creates the admin, then logs a reminder to remove the variable. Remove `ADMIN_PASSWORD` after that first start.
- Or run `npm run create-admin -- "<password>"` once.

Optional — seed the supplied portfolio content pack (`backend/src/data/portfolio-content.json` plus the cover images in `backend/uploads/projects/`):

```bash
npm run seed-content
```

The seed is idempotent: it fills Settings only where values are empty or still legacy placeholders, inserts Skills, Projects, Experience and Posts by natural key without duplicating records or overwriting later admin edits, resolves project `skillNames` to Skill ObjectIds, stores project images as `/uploads/projects/...`, creates the three blog posts as unpublished drafts, and never seeds the sample testimonials. Seeded experience start dates are stored as `TBD` and display as "Dates to confirm" until you enter verified `YYYY-MM` dates in the admin dashboard.

Start the API:

```bash
npm run dev        # node --watch src/server.js
# or: npm start
```

- API: `http://localhost:4000`
- Health check: `GET http://localhost:4000/api/health` → `{ "status": "ok", "time": "..." }`

At startup the server validates required environment variables and **fails fast** with a clear message if something is missing or invalid. Optional integrations that are not configured log warnings listing the missing variables.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev
```

- Site: `http://localhost:5173`
- Admin: `http://localhost:5173/admin`

The Vite dev server proxies `/api`, `/uploads` and `/socket.io` (WebSockets included) to `http://localhost:4000`. Because everything is same-origin in development, the login cookie works without CORS configuration. Leave `VITE_API_URL`, `VITE_SOCKET_URL` and `VITE_TURNSTILE_SITE_KEY` empty for basic local use (contact verification is skipped when `TURNSTILE_SECRET_KEY` is unset outside production).

### 3. Production build (local check)

```bash
cd frontend
npm run build      # outputs to frontend/dist
npm run preview
```

### 4. Local MongoDB and data migration

Local development can use a MongoDB server running on `localhost:27017` instead of Atlas.

**a. Make sure the local MongoDB service is running.** On Windows (PowerShell as Administrator if the service is stopped):

```powershell
Get-Service MongoDB
Start-Service MongoDB          # only if Status is Stopped
```

The Windows MongoDB installer registers `MongoDB` as an automatic service, so it normally starts with Windows and listens on `127.0.0.1:27017`.

**b. Point the backend at the local database.** In `backend/.env`:

```env
MONGODB_URI=mongodb://localhost:27017/portfolio
```

Restart the backend after changing `.env`. `GET http://localhost:4000/api/health` and the startup log (`MongoDB connected`, `Portfolio API listening`) confirm the connection. On an empty `portfolio` database, `GET /api/settings` creates the default settings document and the public site still renders; add your content from the admin dashboard or migrate existing data (below).

**c. Create the local admin account (fresh database only).**

```bash
cd backend
npm run create-admin -- "<at-least-10-char-password>"
```

If you are migrating from a database that already has an `admins` collection, the migration copies that admin hash too, so the existing password keeps working.

**d. Migrate existing data from another MongoDB (for example an old Atlas cluster) into local MongoDB.**

1. Backup the source first (optional but recommended): point `MONGODB_URI` at the source temporarily and run `npm run backup`, or use Atlas/your host's snapshot.
2. In `backend/.env`, keep the target local URI and add the source connection string:

   ```env
   MONGODB_URI=mongodb://localhost:27017/portfolio
   MONGODB_SOURCE_URI=mongodb+srv://<user>:<password>@<cluster>/<old-db>
   MIGRATE_DROP=false
   ```

3. Run the migration from `backend`:

   ```bash
   npm run migrate
   # clean re-sync: drop matching collections in the target first
   npm run migrate -- --drop
   # or set MIGRATE_DROP=true in backend/.env
   ```

   What the script does:
   - Copies every non-system collection (projects, skills, experience, posts, categories, testimonials, settings, messages, appointments, chats, notifications, media, analytics, visitors, admins, etc.) from `MONGODB_SOURCE_URI` to `MONGODB_URI`.
   - Upserts documents by their original `_id` in batches of 500, so it is safe to run again.
   - Recreates secondary indexes (unique, TTL, compound, text) with the same names.
   - Never drops the whole target database; with `--drop` / `MIGRATE_DROP=true` it only drops the target collections that exist in the source before copying.
   - Refuses to run if `MONGODB_SOURCE_URI` is missing or identical to `MONGODB_URI`.

4. Verify: start the backend and check the counts or load the admin dashboard. Example check:

   ```bash
   npm run backup      # writes backend/backups/backup-<date>.json from the target local DB
   ```

   Or confirm in the admin dashboard that Projects, Blog, Inbox and Settings show the expected records. Remove or clear `MONGODB_SOURCE_URI` after migration if you do not want to keep the source credentials in `.env`.

> Note: `MIGRATE_DROP=true` or `--drop` is the cleanest option when copying into a database that already has overlapping data with different `_id`s; without it, conflicting unique values (for example two different documents with the same slug/email) can make the batch fail. Cloudinary-hosted media files keep their URLs and stay on Cloudinary.

**e. Migrating from the legacy MySQL version instead?** Use the existing one-time importer (requires a running MySQL server, not needed for normal MongoDB operation):

```env
MYSQL_HOST=127.0.0.1
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=portfolio_db
```

```bash
cd backend
npm run import-mysql
```

It imports skills, projects, testimonials and settings into the database configured by `MONGODB_URI`. Project images are not copied (re-upload them in the admin dashboard).

**f. Run both sides together.** Terminal 1: `cd backend && npm run dev` → `http://localhost:4000`. Terminal 2: `cd frontend && npm run dev` → `http://localhost:5173`. Vite proxies `/api`, `/uploads` and `/socket.io` to the backend, so the public site, admin login, seeded project images and live features all use the local MongoDB database.

## 5. Environment variables

### Backend (`backend/.env`)

`backend/.env` is gitignored. Never commit real secrets.

#### Runtime and database

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Recommended | `development` locally, `production` when deployed. Enables Secure cookies, mandatory `FRONTEND_URL`, and mandatory Turnstile on contact submissions. |
| `PORT` | No | Default `4000`. Most hosts inject their own port automatically. |
| `MONGODB_URI` | **Yes** | MongoDB Atlas SRV or standard connection string. Startup fails if missing. |
| `MONGODB_SOURCE_URI` | No | Source database used only by `npm run migrate` to copy existing collections into `MONGODB_URI`. |
| `MIGRATE_DROP` | No | `true` makes `npm run migrate` drop matching target collections before copying (same as `npm run migrate -- --drop`). |
| `JWT_SECRET` | **Yes** | At least 32 characters. Signs admin sessions, visitor cookies, Socket.IO tokens, CSRF derivation and duplicate hashes. Startup fails if missing or shorter than 32. |

#### Admin bootstrap

| Variable | Required | Notes |
| --- | --- | --- |
| `ADMIN_PASSWORD` | No | Only used when the database has no admin yet. Minimum 10 characters (bcrypt, cost 12). Remove it after the first successful start. |

#### Frontend origins, links and cookies

| Variable | Required | Notes |
| --- | --- | --- |
| `FRONTEND_URL` | **Yes in production** | Comma-separated list of allowed browser origins, e.g. `https://your-site.vercel.app,https://your-domain.com`. Used for CORS and the Socket.IO origin allowlist. Trailing slashes are tolerated. |
| `PUBLIC_SITE_URL` | No | Public site URL used for absolute links in emails and in `/sitemap.xml` and `/robots.txt`. Defaults to the first entry in `FRONTEND_URL`. |
| `COOKIE_SAMESITE` | No | `lax` (default), `strict`, or `none`. Keep `lax` when the frontend proxies `/api` on the same site (recommended). `none` requires HTTPS and is only needed when the browser calls the API on a different site. |

#### Email delivery (Resend or SMTP/Nodemailer)

| Variable | Required | Notes |
| --- | --- | --- |
| `EMAIL_PROVIDER` | No | `resend` (default) or `smtp`. `smtp` sends through Nodemailer instead of Resend; all other email features (notifications, acknowledgements, replies, retries) work the same. |
| `EMAIL_FROM` | For email | Sender address. Resend: an address on a domain verified in Resend. SMTP/Gmail: the mailbox address, e.g. `Portfolio <you@gmail.com>`. |
| `ADMIN_NOTIFICATION_EMAIL` | For email | Where contact-form notifications are sent. |
| `EMAIL_REPLY_TO` | No | Reply-To for visitor-facing acknowledgement and reply emails. Defaults to `ADMIN_NOTIFICATION_EMAIL`. |
| `RESEND_API_KEY` | For Resend | Resend API key (`re_...`). Ignored when `EMAIL_PROVIDER=smtp`. |
| `RESEND_WEBHOOK_SECRET` | No | Svix signing secret (`whsec_...`) from Resend → Webhooks. Required to verify Resend delivery events. |
| `SMTP_HOST` | For SMTP | SMTP server hostname, e.g. `smtp.gmail.com`. |
| `SMTP_PORT` | No | SMTP port, default `587` (`465` is typical for implicit TLS). |
| `SMTP_SECURE` | No | `true` for implicit TLS (port 465), `false` for STARTTLS (port 587). Defaults to true only on port 465. |
| `SMTP_REQUIRE_TLS` | No | Defaults to `true` on non-secure ports so STARTTLS is mandatory and credentials are never sent in clear text. Set `false` only for a trusted local relay. |
| `SMTP_USER` | For SMTP | SMTP username (for Gmail, the full Gmail address). |
| `SMTP_PASS` | For SMTP | SMTP password. For Gmail use a 16-character **App Password**, never the account password. |

#### Turnstile, Cal.com, Cloudinary, GitHub

| Variable | Required | Notes |
| --- | --- | --- |
| `TURNSTILE_SECRET_KEY` | **Yes in production** | Cloudflare Turnstile secret key. If unset, verification is skipped outside production and **contact submissions are rejected (403) in production**. |
| `CAL_WEBHOOK_SECRET` | For Cal.com sync | Signing secret configured on the Cal.com webhook. The webhook endpoint returns `503` until set. |
| `CLOUDINARY_CLOUD_NAME` | For uploads | Cloudinary dashboard → Product Environment Credentials. |
| `CLOUDINARY_API_KEY` | For uploads | Same location. |
| `CLOUDINARY_API_SECRET` | For uploads | Same location. Uploads return `503` until all three are set. |
| `GITHUB_TOKEN` | No | Optional token with **no scopes** for public data. Raises GitHub API limit from 60 to 5,000 requests/hour. |
| `GITHUB_API_URL` | No | Default `https://api.github.com`. Mostly useful for testing/github enterprise. |

#### Analytics

| Variable | Required | Notes |
| --- | --- | --- |
| `ANALYTICS_TIMEZONE` | No | Valid IANA timezone used to bucket the daily chart, e.g. `Africa/Kigali` or `UTC` (default). Startup rejects invalid values. |
| `ANALYTICS_RETENTION_DAYS` | No | Whole number `1`–`3650`, default `180`. Analytics events are auto-deleted by a MongoDB TTL index after this window. |

#### Legacy MySQL import only

These are used only by `npm run import-mysql` (one-time migration script); the running app never reads them.

| Variable | Notes |
| --- | --- |
| `MYSQL_HOST` | Default `127.0.0.1` |
| `MYSQL_USER` | Default `root` |
| `MYSQL_PASSWORD` | Default empty |
| `MYSQL_DATABASE` | Default `portfolio_db` |

### Frontend (`frontend/.env`)

Vite injects `VITE_*` variables at **build time**, so rebuild/redeploy after changing them.

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_API_URL` | No | Base URL for REST calls. Leave **empty** to call `/api` on the frontend's own origin (dev proxy in development, `vercel.json` / Cloudflare Pages `functions/` in production). Set only when the frontend calls the backend directly on another origin. |
| `VITE_SOCKET_URL` | **Yes in production when the API is on another origin** | Backend origin for Socket.IO (e.g. `https://your-backend.onrender.com`). Vercel/Netlify/Cloudflare Pages cannot proxy WebSockets, so without this the live chat, visitor presence and dashboard realtime notifications cannot connect in production. Leave empty in development. |
| `VITE_TURNSTILE_SITE_KEY` | For production | Public Cloudflare Turnstile site key paired with the backend's `TURNSTILE_SECRET_KEY`. When empty the widget is not rendered; in production the backend will reject contact submissions without a token. |

## 6. External integrations

Every integration is optional for starting the server locally, but each feature reports "not configured" until its credentials are set. Configure them from the deployed backend URL once you know it.

### 6.1 Email delivery (Resend or SMTP/Nodemailer)

The backend sends transactional email through [Resend](https://resend.com) by default, or through any SMTP server using [Nodemailer](https://nodemailer.com) when `EMAIL_PROVIDER=smtp`:

| Email | Trigger | Recipient | Notes |
| --- | --- | --- | --- |
| Admin notification | Contact form submitted | `ADMIN_NOTIFICATION_EMAIL` | Reply-To is set to the visitor's address so replying from your inbox reaches them. |
| Visitor acknowledgement | Contact form submitted **and** `acknowledgementsEnabled` is on in Website Settings | Visitor | Optional. Reply-To is `EMAIL_REPLY_TO` or `ADMIN_NOTIFICATION_EMAIL`. |
| Admin reply | Admin replies from Contact Inbox (`POST /api/messages/:id/reply`) | Visitor | Sent from `EMAIL_FROM`; idempotency key derived from message + reply body. |

#### SMTP with Nodemailer (no custom domain needed)

Use this when you do not own a sending domain. A Gmail account works with an **App Password**:

1. Enable 2-Step Verification on the Google account, then create an App Password at **Google Account → Security → 2-Step Verification → App passwords**.
2. In Render → backend → Environment set:
   ```env
   EMAIL_PROVIDER=smtp
   EMAIL_FROM=Portfolio <rwemamiguel9@gmail.com>
   ADMIN_NOTIFICATION_EMAIL=rwemamiguel9@gmail.com
   EMAIL_REPLY_TO=rwemamiguel9@gmail.com
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=rwemamiguel9@gmail.com
   SMTP_PASS=<16-character Google App Password>
   ```
   Port `587` with `SMTP_SECURE=false` also works (STARTTLS is required by default). Never commit the App Password; `backend/.env` is ignored and secrets belong only in Render.
3. Deploy/restart Render. Existing failed jobs can be resent with **Retry notification email**; the provider is chosen at retry time, so switching from Resend to SMTP retries the failed job through SMTP.
4. Gmail works for a portfolio contact form but has daily sending limits. SMTP delivery tracking stops at `sent`; Resend webhooks only apply when `EMAIL_PROVIDER=resend`.

#### Resend: domain, SPF, DKIM and DMARC

Resend requires a sending domain whose DNS you control; `*.pages.dev` / `*.vercel.app` hostnames cannot be added because their DNS zones belong to the hosting provider. Use your own domain (e.g. `mail.your-domain.com`), or use the SMTP/Nodemailer option above.

1. In Resend → **Domains**, add your sending domain (a subdomain such as `mail.your-domain.com` is fine).
2. Copy Resend's DNS records into your DNS provider:
   - **SPF** — the `TXT` record Resend gives you (often on `send.<domain>` or the root, depending on setup).
   - **DKIM** — the `TXT` record(s) Resend gives you (selector names are provider-specific).
   - Optionally the `MX` record Resend shows if you want replies/bounces handled by Resend on that subdomain.
3. Wait until Resend shows the domain as **Verified** before setting `EMAIL_FROM` to an address on that domain. `EMAIL_FROM` must be on a verified domain or Resend rejects the send.
4. Add a DMARC record for the sending domain so mailbox providers can see your policy:
   - Start with monitoring: `_dmarc.your-domain.com TXT "v=DMARC1; p=none; rua=mailto:dmarc@your-domain.com"`
   - Once reports look clean, tighten to `p=quarantine` then `p=reject`.

Resend's dashboard shows the exact record names/values for your account — always use those values rather than copying generic ones.

#### Delivery persistence and retries

Order of operations for a contact submission: validate → Turnstile → dedupe → **save `Message` first** → queue email delivery → respond to the visitor. Email failures never lose the submission or turn into a visitor-facing error.

- Every email is a persisted `EmailDelivery` job with a unique `idempotencyKey` and `maxAttempts` of 5. Resend receives the same idempotency key on every retry, so a retried job cannot send twice; Nodemailer/SMTP reuses a stable `Message-ID` per job to help receiving servers de-duplicate.
- Retry backoff for automatic retries: **1, 5, 15, 60, 240 minutes**. The server worker (`processDueDeliveries`) runs every 60 seconds and picks up due `retrying` jobs, or `pending` jobs that were left untouched for more than 10 minutes. Exhausted jobs become `failed`.
- Email status values: `pending`, `sent`, `delivered`, `bounced`, `complained`, `failed`, `retrying`.
- `Message` records mirror delivery state in `emailStatus`, `emailProvider`, `providerMessageId`, `emailSentAt`, `emailLastError`, `emailAttempts`, `emailLastAttemptAt`. Replies increment `replyCount` and set `repliedAt`.
- Admin controls in Contact Inbox: **Retry** (`POST /api/messages/:id/retry`; returns `409` if the notification was already sent or delivered, `502` with the updated message if the provider still fails) and **Reply** (`POST /api/messages/:id/reply`; stores the sent reply and returns `502` with a safe error if Resend cannot send).

#### Resend webhook (delivery tracking)

1. Resend → **Webhooks** → Add endpoint: `https://<your-backend-host>/api/webhooks/resend`.
2. Subscribe to at least: `email.sent`, `email.delivered`, `email.bounced`, `email.complained`, `email.failed` (`email.delivery_delayed` and unknown events are acknowledged without changing state).
3. Copy the signing secret (`whsec_...`) into `RESEND_WEBHOOK_SECRET`.

How it is processed:

- Mounted **before** the JSON body parser and reads the exact raw request body.
- Verifies the Svix signature headers (`svix-id`, `svix-timestamp`, `svix-signature`) with `RESEND_WEBHOOK_SECRET`. Missing headers or a bad signature → `401`.
- Idempotency: each webhook is claimed in `WebhookEvent` (provider `resend`, unique event key) before processing; duplicates are acknowledged without reprocessing.
- `email.delivered` → delivery `delivered`, message `emailStatus: 'delivered'`; `email.bounced` → `bounced` plus an admin notification; `email.complained` → `complained` plus an admin notification; `email.failed` → `failed` plus an admin notification; `email.sent` records `sentAt`.

### 6.2 Cloudflare Turnstile

1. Cloudflare dashboard → **Turnstile** → Add widget for your site domain(s). Use the test keys during local development if you want to exercise the widget.
2. Put the **site key** in `frontend/.env` as `VITE_TURNSTILE_SITE_KEY` (public, baked into the build).
3. Put the **secret key** in `backend/.env` as `TURNSTILE_SECRET_KEY`.

Behavior (`backend/src/lib/turnstile.js`, `POST /api/messages`):

- With `TURNSTILE_SECRET_KEY` set, the backend verifies `turnstileToken` against `https://challenges.cloudflare.com/turnstile/v0/siteverify` (8 s timeout) and rejects with `403 "Human verification failed. Please refresh the page and try again."` on failure or missing token.
- With the secret unset, verification is skipped outside production; **in `NODE_ENV=production` submissions are rejected** (and a warning is logged at startup). A production deployment without Turnstile cannot silently lose bot protection.
- The contact form's Turnstile widget resets after each successful submission.

### 6.3 Cal.com embedding and webhooks

#### Embed

- The site loads Cal.com's official embed script (`frontend/src/lib/calEmbed.js`) with `theme: 'dark'` and brand colour `#C6F432`; no wrapper library is used.
- In the dashboard → **Website Settings**, set `calendarUrl` to your Cal.com link slug (for example `your-username/intro-call`; a full `https://cal.com/...` URL is normalised) . The public "Book a call" button opens the booking flow in an in-page modal. Booking button clicks are tracked as `booking_click` events, which stay distinct from actual bookings (bookings only come from verified webhooks).
- `discordUrl`/`linkedinUrl` etc. are plain profile links and unrelated to Cal.com.

#### Webhook

1. Cal.com → **Settings → Developer → Webhooks** → New webhook.
2. Endpoint URL: `https://<your-backend-host>/api/webhooks/cal`.
3. Set a signing **secret** and put the same value in `backend/.env` as `CAL_WEBHOOK_SECRET`. The endpoint returns `503` when the secret is not configured.
4. Subscribe to booking events: `BOOKING_CREATED`, `BOOKING_RESCHEDULED`, `BOOKING_CANCELLED`, `BOOKING_REJECTED`.

Verification and processing (`backend/src/routes/webhooks-cal.js`):

- Mounted before the JSON body parser; the exact raw body bytes are used.
- Expected signature: hex `HMAC-SHA256(CAL_WEBHOOK_SECRET, rawBody)`. Provided in header `X-Cal-Signature-256` (case-insensitive header lookup, trimmed, lower-cased) and compared in constant time. Missing/invalid → `401 {"error":"Invalid signature."}`. Malformed JSON or non-object payload → `400`.
- Idempotency: event key is the SHA-256 of the raw payload, claimed in `WebhookEvent` (provider `cal`). A duplicate returns `200 { "received": true, "duplicate": true }`. If processing throws, the claim is marked failed and the endpoint returns `422` (so Cal.com can retry).
- Unknown trigger events are acknowledged with `{ "received": true, "ignored": true }`.

| Trigger | Effect on `Appointment` | Extras |
| --- | --- | --- |
| `BOOKING_CREATED` | Creates (or updates) the appointment with `status: 'scheduled'`. Requires `startTime` and `endTime` or returns `422`. | Tracks `booking_created`; creates an `appointment_created` notification. |
| `BOOKING_RESCHEDULED` | Upserts the appointment with `status: 'rescheduled'` and the new times. If `rescheduleUid` differs from the new booking `uid`, the previous appointment is marked `rescheduled` with `rescheduledToUid`. Requires times. | Tracks `booking_rescheduled`; creates an `appointment_rescheduled` notification. |
| `BOOKING_CANCELLED` | Marks the appointment `status: 'cancelled'`, stores `cancellationReason`. If the booking is unknown but carries times, it is created as cancelled. **Cancelled records are retained, never deleted.** | Tracks `booking_cancelled`; creates an `appointment_cancelled` notification. |
| `BOOKING_REJECTED` | Same handling as cancellation but `status: 'rejected'`. | Creates an `appointment_rejected`-style cancellation notification (title says "Appointment rejected"). |

Stored fields include `calBookingUid`, `eventTitle`, attendee name/email/timezone, organizer name/email/timezone, `startTime`/`endTime` (UTC `Date`), `timezone`, `meetingUrl`, `location`, `additionalInfo`, `cancellationReason`, `rescheduleUid`, `rawEventType`, `rawPayload`, `lastSyncedAt`, `internalNote`.

Admin access is read-only for Cal.com data: only `internalNote` can be edited (`PATCH /api/appointments/:id`), and every change emits `appointment:update` to open dashboards. The Appointments panel displays times correctly for the event/attendee timezone using `date-fns-tz` and offers Upcoming / Past / All views, status filters, search, an agenda list and a calendar grid.

> Separate from the Contact Inbox: appointments are sourced only from verified Cal.com webhooks and never mixed with contact messages, and contact messages are never used to create appointments.

### 6.4 Cloudinary uploads

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Without them upload endpoints return `503` and the Media Library / Resume upload explain that the service is not configured.

Validation pipeline for both upload types (all failures return a safe generic message — provider errors are never leaked):

- `multer` memory storage, exactly 1 file, **max 5 MB**; oversized files → `400`.
- **Images** (Media Library, multipart field `image`): allowed MIME types `image/jpeg`, `image/png`, `image/webp`, `image/gif`; extension must match the MIME type; magic bytes must confirm JPEG / PNG / WEBP / GIF. Uploaded to Cloudinary folder `portfolio/images` with `allowed_formats: ['jpg','jpeg','png','webp','gif']`. The upload is catalogued as a `Media` document (`type: 'image'`, `url`, `publicId`, `folder`, `width`, `height`, `format`, `bytes`, `originalName`).
- **Resume** (Resume panel, multipart field `resume`): PDF only (`application/pdf`, `.pdf` extension, `%PDF-` magic bytes), uploaded to folder `portfolio/resumes`, stored as a `Media` document with `type: 'resume'`, and saved to `settings.resumeUrl`. Public `GET /api/resume` then redirects/serves that PDF. Without an uploaded resume, `GET /api/resume` generates a PDF live from database content using PDFKit.
- **Deleting** (`DELETE /api/upload/media/:id`) removes the Cloudinary asset (by `publicId`) and the catalogue entry. The **active resume** (`Media.type === 'resume'` whose URL equals `settings.resumeUrl`) is protected: deletion returns `409` until you upload a replacement or reset the resume.
- `DELETE /api/resume/upload` clears `settings.resumeUrl` (falling back to the generated PDF) and cleans up the superseded upload.
- Cloudinary failure on upload returns `502` with a safe message and leaves no catalogue entry behind. Deleting a file when Cloudinary is not configured still removes the catalogue entry.

Create a Cloudinary account, copy the credentials from the dashboard, and optionally restrict uploads with an unsigned-upload preset guard — the backend always uploads server-side with the API secret, so no unsigned preset is needed.

Seeded project covers are stored locally in `backend/uploads/projects/` and served at `/uploads/projects/...` (development proxies `/uploads` through Vite; production rewrites/proxies it through Vercel, Netlify or Cloudflare Pages Functions). New images and resumes uploaded from the admin dashboard continue to use Cloudinary, and the frontend renders both absolute Cloudinary URLs and local `/uploads/...` paths through `frontend/src/lib/media.js`. If you host the frontend and backend on different origins, set `VITE_API_URL` so `/uploads/...` URLs point at the backend.

### 6.5 GitHub activity

- `GITHUB_TOKEN` is optional. A token with **no scopes** is sufficient for public repository data and raises the GitHub API limit from 60 to 5,000 requests/hour.
- The GitHub section reads `settings.githubUsername` (or derives the username from `settings.githubUrl`), then fetches `GET /users/<username>/repos?sort=pushed&per_page=50` and `GET /users/<username>/events/public?per_page=100` via the backend (`GET /api/github`).
- Only the first 12 non-fork, non-archived repositories are returned, sorted with `settings.githubFeaturedRepos` first, then by most recently pushed.
- Activity is a 14-day strip counting `PushEvent`s per day.
- Results are cached in memory for 10 minutes per username + featured list. If GitHub errors and a cached result exists, the cached result is returned; otherwise `502` with a safe message.

## 7. Contact form pipeline

`POST /api/messages` handles public contact submissions in this exact order:

1. **Rate limit** — 5 submissions per hour per IP (`express-rate-limit`, 429 with a safe message once exceeded).
2. **Validation** — Zod (`contactSchema`): `name` (1–100), `email` (valid, normalized lower-case), optional `subject` (≤200), `message` (1–5000), optional `pageUrl` (≤300). Invalid input → `400`.
3. **Honeypot** — `website` is a hidden field humans never fill. If non-empty: respond `201 { ok: true }` and store/send nothing.
4. **Turnstile** — verified as described in [§6.2](#62-cloudflare-turnstile); failure → `403`.
5. **Duplicate protection** — HMAC fingerprint of normalized email + subject + message in a 10-minute bucket, stored in the unique `dedupeHash` index. A duplicate inside the window returns `200 { ok: true, duplicate: true }` and neither creates a second message nor sends another email. A race that hits MongoDB duplicate key error `11000` is handled the same way.
6. **Persist first** — the `Message` is saved with `status: 'new'`, `read: false`, `emailStatus: 'pending'`, `emailProvider: 'resend'`.
7. **Analytics** — `contact_submit` is tracked (failures never affect the response).
8. **Realtime + notification** — emits `inbox:new` to admins and creates a `contact_message` notification.
9. **Email queue** — queues the admin notification; if `settings.acknowledgementsEnabled` is true, also queues the visitor acknowledgement. Each delivery is attempted immediately; failures are recorded on `Message` and retried by the worker.
10. Respond `201 { ok: true, id }`.

Admin inbox endpoints (all require an authenticated admin; mutations also require CSRF):

- `GET /api/messages` — paginated `{ items, total, page, pages, limit, unread }`; query: `page`, `limit`, `q` (search), `status=unread|new|read|archived|active`, `emailStatus` (any status incl. `complained`).
- `GET /api/messages/unread-count` → `{ unread }`.
- `GET /api/messages/:id`, `PATCH /api/messages/:id` (`{ read?, status? }`), `POST /api/messages/:id/read`, `POST /api/messages/:id/archive`.
- `POST /api/messages/:id/retry` — retries the admin notification email.
- `POST /api/messages/:id/reply` — `{ subject?, body }`; sends the reply email and records `replyCount`/`repliedAt`.
- `DELETE /api/messages/:id` — deletes the message and its pending email jobs.

Each mutation emits `inbox:update` (or `inbox:removed`) to open dashboards.

## 8. Visitor analytics

Privacy model:

- **No raw IP addresses are stored** in analytics documents. A keyed hash of the IP is only used transiently inside the login route for a security notification fingerprint, never in analytics.
- On first visit, `GET /api/analytics/session` creates (or resumes) a server-generated anonymous `visitorId` and `sessionId` and sets an **HTTP-only signed cookie** `visitor_token` (valid 365 days, `SameSite=Lax`, `Secure` in production). The cookie format is `visitorId.sessionId.issuedAt.hmac` (HMAC-SHA256 with `JWT_SECRET`). Clients never choose their own visitor id.
- The same response returns `{ socketToken, isNewVisitor, isNewSession }`; `socketToken` is a short-lived visitor Socket.IO token (purpose `visitor-socket`) so the browser can connect without ever seeing the cookie value.
- A new session starts when the prior session has been idle for more than 30 minutes (`VISITOR_SESSION_TTL_MS`).
- **Bots are excluded** by user-agent checks. **Admin traffic is excluded**: `POST /api/analytics/events` returns `202` without recording when a valid admin cookie is present, and the frontend tracking helper skips `/admin*` paths and stopped sockets on admin pages.
- Events are stored in `AnalyticsEvent` with a MongoDB TTL index of `ANALYTICS_RETENTION_DAYS` days (default 180, max 3650).

Tracked event types (`AnalyticsEvent.type`):

| Type | Source |
| --- | --- |
| `pageview` | Public pages via `POST /api/analytics/events` (deduplicated per visitor + session + path + short time window) |
| `project_view` | Project card becoming visible (deduplicated per visitor + session + project; also increments `Project.views`) |
| `blog_view` | Blog post view (deduplicated per visitor + session + post; also increments `Post.views`) |
| `click`, `project_click`, `external_click` | Outbound/project link clicks |
| `github_click` | GitHub links / repo clicks |
| `resume_download` | Resume download button |
| `booking_click` | Cal.com booking button click (intent only) |
| `contact_submit` | Successful contact submission (server-side) |
| `booking_created`, `booking_rescheduled`, `booking_cancelled` | Verified Cal.com webhooks (server-side — never from the browser) |

Client API: `POST /api/analytics/events` accepts `pageview` and the client event types above, rate-limited to 120 events/minute per IP.

Dashboard: `GET /api/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` (admin). Range defaults to the last 30 days, max 366 days. All aggregation is done with MongoDB aggregation pipelines (no loading all events into Node). Daily buckets use `ANALYTICS_TIMEZONE`. Response shape:

```jsonc
{
  "range": { "from": "...", "to": "...", "timezone": "UTC", "sameDay": false },
  "live": { "online": 0, "pages": {} },          // current Socket.IO presence, NOT historical uniques
  "overview": {
    "pageviews": 0, "events": 0, "uniqueVisitors": 0, "sessions": 0, "visitorProfiles": 0,
    "returningVisitors": 0, "newVisitors": 0, "contactSubmits": 0, "resumeDownloads": 0,
    "githubClicks": 0, "projectViews": 0, "blogViews": 0, "bookingClicks": 0,
    "bookings": 0, "bookingsCancelled": 0, "bookingsRescheduled": 0,
    "bookingConversionRate": null                // bookings / bookingClicks; null when no clicks
  },
  "series": [ { "date": "YYYY-MM-DD", "pageviews": 0, "events": 0, "uniqueVisitors": 0, "sessions": 0,
                "bookings": 0, "contactSubmits": 0, "resumeDownloads": 0 } ],
  "topPages": [], "topClicks": [], "sources": [], "devices": [], "eventTypes": [],
  "topProjects": [ { "id": "...", "title": "...", "views": 0 } ],
  "topPosts": [ { "id": "...", "title": "...", "slug": "...", "views": 0 } ]
}
```

The Analytics panel renders only what the API returns — no placeholder or fabricated data; empty series render as zero/flat values.

## 9. Live chat and Socket.IO events

### Architecture

- The Socket.IO server shares the HTTP server (`backend/src/sockets/index.js`), allows only origins listed in `FRONTEND_URL`, and limits HTTP buffer size to 100 kB.
- **Handshake authentication** (`auth.token` required):
  - Tokens with purpose `socket` are admin dashboard tokens from `GET /api/auth/socket-token` (120 s lifetime, bound to the admin session id and `tokenVersion`; password changes invalidate them). On success the socket joins room `admins`.
  - Otherwise the token is verified as a visitor socket token (purpose `visitor-socket`, issued by `GET /api/analytics/session`, 15 min lifetime) and the visitor must exist in `VisitorSession`. The visitor id comes **only** from the signed token; the socket's personal room is `chat:<visitorId>`.
  - No token or invalid token → connection error.
- **Chat identity**: one `ChatSession` per `visitorId` (unique index), with `name`, `messages: [{ from: 'visitor'|'admin', text, at }]`, `unreadByAdmin`, `unreadByVisitor`, `status: 'open'|'closed'`, `lastMessageAt`, `closedAt`, `archivedAt`.
- **Availability**: a visitor can start/send only while at least one admin dashboard tab is connected and in accepting mode (`chatOpen()`). The widget receives `admin:presence { online }`.
- **Limits**: message text is control-character-stripped and truncated to 1,000 characters; a chat holds at most 500 messages; visitors are limited to 25 chat starts/minute and 25 messages/minute; admins to 30 replies per 10 seconds; empty text is rejected.
- The frontend keeps the admin socket provider mounted only inside `/admin/dashboard`, and the visitor socket (`LiveTracker`, `ChatWidget`) closes on `/admin*` so an admin tab is never counted as a visitor.

### Visitor events

Connect with the `socketToken` from `GET /api/analytics/session`:

```js
io(socketUrl, { auth: { token: socketToken }, withCredentials: true })
```

**Visitor → Server**

| Event | Payload | Ack / behavior |
| --- | --- | --- |
| `page:view` | `{ path }` | Presence-only path update (no ack). Path is sanitized to a leading-`/` path without query/hash, max 200 chars. |
| `presence:page` | `{ path }` | Same as `page:view`; used by the tracker for presence-only updates. |
| `chat:start` | `{ name }` | Ack `{ ok: true, name, messages: [{ from, text, at }], status, closed? }` or `{ ok: false, error }` where `error` is `offline` \| `slow-down` \| `server`. Reuses the visitor's existing chat if one exists. |
| `chat:message` | `{ text }` | Ack `{ ok: true }` or `{ ok: false, error }` where `error` is `empty` \| `slow-down` \| `offline` \| `no-session` \| `closed` \| `limit` \| `server`. |

**Server → Visitor**

| Event | Payload | When |
| --- | --- | --- |
| `admin:presence` | `{ online }` | On connect and whenever any admin dashboard starts/stops accepting chats. Also broadcast to all sockets. |
| `chat:message` | `{ message: { from, text, at }, sessionId }` | New message in this visitor's room (admin replies or echoes to the visitor's other tabs). |
| `chat:closed` | `{ reason: "This conversation was archived." }` | The admin closed/archived the conversation (`PATCH /api/chats/:id { status: 'closed' }`). |
| `settings:update` | Full public settings document | Broadcast to all sockets when an admin saves Website Settings, so open tabs update instantly. |

### Admin events

Connect with the `token` from `GET /api/auth/socket-token` (see `frontend/src/lib/socket.js`).

**Admin → Server**

| Event | Payload | Ack / behavior |
| --- | --- | --- |
| `chat:accepting` | `true` \| `false` | Adds/removes this dashboard connection from the accepting set and broadcasts `admin:presence`. |
| `chat:reply` | `{ sessionId, text }` | Ack `{ ok: true }` or `{ ok: false, error }` where `error` is `empty` \| `slow-down` \| `no-session` \| `closed` \| `limit` \| `server`. Appends the admin message, sets `unreadByAdmin: false`, `unreadByVisitor: true`. |

**Server → Admin (room `admins`)**

| Event | Payload | When |
| --- | --- | --- |
| `analytics:live` | `{ online, pages }` | Emitted on connect and at most every 400 ms while visitors connect/move/disconnect. `online` = distinct connected visitor ids; `pages` = `{ [path]: count }`. |
| `analytics:click` | `{ label, path, type, at }` | A tracked click-type event arrives (`click`, `project_click`, `external_click`, `github_click`, `resume_download`, `booking_click`). |
| `chat:state` | `{ online }` | On admin connect and whenever chat availability changes (whether any admin is accepting). |
| `chat:message` | `{ session, message }` | A visitor or admin chat message is stored. `session` is `{ id, visitorId, name, unreadByAdmin, unreadByVisitor, status, lastMessageAt, preview }`; `message` is `{ from, text, at }`. |
| `chat:update` | Full chat document | `PATCH /api/chats/:id` changed status/unread flags. |
| `chat:removed` | `{ id }` | Chat deleted (`DELETE /api/chats/:id`). |
| `inbox:new` | Full `Message` document | New contact submission stored (after validation, Turnstile, dedupe). |
| `inbox:update` | `{ id, ...changedFields }` | Message read/archived/replied/unread flags changed. |
| `inbox:removed` | `{ id }` | Message deleted. |
| `notification:new` | Full notification document | Any notification is created (contact message, chat message, security alert, appointment event, email failure/bounce). |
| `notification:update` | `{ id, read }` or `{ all: true }` | A notification was marked read, or all were marked read. |
| `appointment:update` | Full appointment document | `internalNote` was updated (the only editable field). |

Chat REST endpoints (admin): `GET /api/chats?status=open|closed|all&q=&page=&limit=`, `GET /api/chats/unread-count`, `GET /api/chats/:id`, `PATCH /api/chats/:id` (`{ unreadByAdmin?, status? }`), `POST /api/chats/:id/read`, `DELETE /api/chats/:id`.

## 10. Admin dashboard

Sign in at `/admin` (the session cookie lasts 8 hours). Logged-in admins visiting `/admin` are redirected to `/admin/dashboard`.

| Section | Key | What you can do |
| --- | --- | --- |
| Overview | `overview` | At-a-glance counts, recent messages/chats/notifications, quick navigation. |
| Projects | `projects` | Create/edit/delete/reorder projects with published/featured toggles, case-study fields, technologies, cover image, links and impact metrics. |
| Skills | `skills` | Manage skills with category, proficiency, optional icon/years and a featured flag; reorder. |
| Experience | `experience` | Manage roles/timeline entries; reorder. |
| Blog | `posts` | Drafts and published posts with category, slug, excerpt, content, optional per-post SEO title and cover image. |
| Testimonials | `testimonials` | Manage quotes, authors, roles, published flag; reorder. |
| Contact Inbox | `inbox` | Search/filter messages, read/unread/archive, retry delivery, reply by email, delete. No appointments here. |
| Appointments | `appointments` | View Cal.com bookings (upcoming/past/all, calendar, filters), open details, edit internal note. Read-only otherwise. |
| Live Chat | `chat` | Reply in realtime, mark read/unread, close (archive) or delete conversations, toggle accepting chats. |
| Visitor Analytics | `analytics` | Date-range analytics: live vs historical, overview metrics, daily chart, top pages/projects/posts/clicks/sources/devices. |
| Notifications | `notifications` | Unread badge, dropdown and full list; mark read, mark all read, delete. |
| Media Library | `media` | Upload/search/copy/delete Cloudinary images; the active resume is protected from deletion. |
| Resume | `resume` | Upload a PDF resume, reset to the generated resume, preview/download. |
| Website Settings | `settings` | Profile, contact & social links, hero/about text, section order and visibility, SEO defaults, email acknowledgement toggle, booking link. Theme is fixed. |
| Security & Account | `security` | Change admin password (min 10 chars), session details. |

The dashboard is lazy-loaded as a separate bundle, so the public site does not pay for its JavaScript.

## 11. Security

**Transport and headers**

- `helmet` with CSP disabled on this service (it only returns JSON, PDFs and XML, never HTML pages); `X-Powered-By` disabled; cross-origin resource policy set to `cross-origin` so generated PDFs and assets can load.
- Frontend hosts send `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'`, HSTS, `Referrer-Policy`, `Permissions-Policy` and `X-Content-Type-Options` via `frontend/public/_headers` (Cloudflare Pages) and `frontend/vercel.json` (Vercel).
- The Cloudflare Pages `/api/*` proxy strips client-supplied `X-Forwarded-For`/`X-Forwarded-Host`/`X-Real-IP` and forwards only the edge-verified `CF-Connecting-IP` as `X-Forwarded-For`.
- `cors` restricted to `FRONTEND_URL` origins with credentials, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS` and headers `Content-Type, X-CSRF-Token, X-Requested-With`.
- `requireTrustedOrigin` blocks state-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) whose `Origin`/`Referer` is not in the allowlist — defence in depth alongside CSRF tokens.
- `app.set('trust proxy', 1)` for correct client IPs behind Render/Vercel/Netlify-style proxies.
- Body limits: JSON `300kb`; webhook raw bodies `256kb`; uploads 5 MB via multer. Oversized bodies return `413`/`400` JSON errors.

**Admin authentication and sessions**

- Single admin account (`Admin` model) with bcrypt hash (cost 12). Login is rate-limited to 10 attempts per 15 minutes per IP, and compares against a dummy bcrypt hash when no admin exists to equalize timing.
- Login issues an 8-hour JWT in the HTTP-only `token` cookie (`SameSite` from `COOKIE_SAMESITE`, default `Lax`; `Secure` when `NODE_ENV=production`). The token carries the session id and `tokenVersion`.
- **CSRF**: a readable `csrf_token` cookie holds `HMAC(JWT_SECRET, "csrf:" + sessionId)`. Every authenticated mutation must send the matching `x-csrf-token` header (`requireAdmin` → `requireAuth` → `requireCsrf`), and the value is also compared against the session-bound value derived server-side. Missing/mismatched → `403 "Security token missing or invalid. Refresh the page and try again."`. Login, logout, `GET /api/auth/me` and change-password return a fresh `csrfToken`, so the SPA recovers after reloads. `GET /api/auth/socket-token` returns the short-lived admin socket token.
- **Password change** (`POST /api/auth/change-password`, min 10 characters) increments `tokenVersion`, invalidating every other session and socket connection; the current browser receives a fresh cookie/token pair.
- Logout clears both cookies, bumps `tokenVersion` (revoking copied tokens) and disconnects every admin dashboard socket.
- Security notifications are created for failed admin logins and password changes.
- The `Admin` model has no public registration route.

**Input validation and NoSQL injection**

- Every write route validates with Zod schemas (`src/validation/schemas.js`); generic CRUD resources use per-model schemas and strip unknown fields.
- `sanitizeRequestKeys` middleware walks `req.body`, `req.query` and `req.params` and rejects keys starting with `$`, containing `.`, or named `__proto__` / `constructor` / `prototype` anywhere nested, as well as payloads nested deeper than 8 levels → `400`. Contact `name`/`subject` reject control characters, and outbound email subjects are stripped to a single line.
- `mongoose` queries never interpolate raw user objects; regex search inputs are escaped.
- The error handler maps known errors to safe messages (`400`, `409` duplicate, custom statuses) and returns generic `500 "Something went wrong on the server."` for everything else — stack traces and provider details never reach clients. Structured request logs include a request id (`X-Request-Id` response header).

**Rate limiting**

| Route | Limit |
| --- | --- |
| `POST /api/auth/login` | 10 / 15 min / IP |
| `POST /api/messages` | 5 / hour / IP |
| `POST /api/analytics/events` | 120 / minute / IP |
| `/api/*` global (except `/api/health` and webhooks mounted earlier) | 900 / 15 min / IP |
| Socket visitor `chat:start` | 25 per minute per visitor |
| Socket visitor `chat:message` | 25 per minute per visitor (separate bucket from `chat:start`) |
| Socket visitor presence updates | 60 per 10 seconds per socket; max 8 sockets per visitor |
| Socket admin `chat:reply` | 30 per 10 seconds per admin socket |

**Upload hardening**

- Memory storage only (no files written to server disk), one file per request, 5 MB limit.
- Allow-listed MIME types + extension match + magic-byte verification (`uploadValidation.js`). Wrong field name or unexpected file returns a safe `400`.
- Cloudinary upload happens server-side with configured credentials; folder and allowed formats are enforced (`portfolio/images`, `portfolio/resumes`).
- Cloudinary/provider failures return generic `502` errors; raw provider messages are logged server-side only.

**Webhooks**

- Both webhook routes are mounted before `express.json()` and consume the exact raw body.
- Resend: Svix signature verification with `RESEND_WEBHOOK_SECRET`. Cal.com: constant-time HMAC-SHA256 comparison of `X-Cal-Signature-256` with `CAL_WEBHOOK_SECRET`.
- Both use `WebhookEvent` claims for idempotency and keep raw payload only on appointment records.

**Socket.IO**

- Origin allowlist, auth token required, admin vs visitor token purposes separated, admin `tokenVersion` verified, visitor existence verified, room membership derived from signed identity, 100 kB buffer, text sanitization/truncation, per-actor message rate limits, presence paths restricted to `/`, `/blog` and `/blog/:slug`, concurrent visitor sockets capped per visitor.

**Dependencies**

- `npm audit` reports **0 vulnerabilities** in both `backend/` and `frontend/` after upgrades (Vite 8, React Router 7, ws 8.23.4). Use plain `npm audit fix`; avoid `--force` unless you have reviewed the breaking changes.

**Secret hygiene**

- `.env` files are gitignored in both packages. `.env.example` files contain only placeholders. Secrets are read only on the server; no secret is exposed to the Vite client bundle (only `VITE_*` values are, by design).

## 12. SEO and performance

- `useSeo()` (`frontend/src/lib/useSeo.js`) updates `document.title`, meta description, canonical URL, robots (`noindex` for admin pages) and Open Graph/Twitter tags on route changes. The public home page uses settings SEO defaults; blog index and each blog post set their own title/description/image/slug URL; unknown routes render a no-index 404.
- The backend serves `GET /robots.txt` (disallows `/admin` and `/api/`, references the sitemap), `GET /sitemap.xml` (home, `/blog`, and every published post, up to 1,000) and `GET /rss.xml` (RSS 2.0 feed of the latest 50 published posts, cached 10 minutes). All are proxied from the frontend origin by `vercel.json` or the Cloudflare Pages Functions in `frontend/functions/` so they appear on your public domain, and `frontend/index.html` advertises the feed via `<link rel="alternate" type="application/rss+xml">`. Set `PUBLIC_SITE_URL` to your canonical public URL.
- Route-level code splitting: `PublicSite`, `BlogIndex`, `BlogPost`, `AdminDashboard`, `AdminLogin` and heavy admin features are loaded with `React.lazy` + `Suspense`. The public landing bundle stays small (~61 kB for PublicSite; the admin chunk with Recharts is loaded only on `/admin/dashboard`).
- Images are lazy-loaded; Cloudinary URLs in the UI request appropriately sized/optimized variants where configured; admin lists are paginated (and large lists filter client-side with search).
- Forms have associated labels, error messages use `role="alert"`, buttons have `aria-label`/disabled states, focus styles are visible, and modals/drawers close on Escape.
- Admin panels refresh data from real endpoints; pagination params (`page`, `limit`) keep responses bounded.

**SPA limitation — social previews for deep links.** The frontend is a client-rendered single-page app. Search engines that execute JavaScript can index titles and content, and the sitemap/robots/canonical tags help, but most social/link-preview crawlers (WhatsApp, Slack, X/Twitter cards, Facebook, LinkedIn) do **not** execute JavaScript. They will read the generic `title`/description/OG image from `frontend/index.html` for every URL, including `/blog/:slug`. Accurate per-page social previews require prerendering/SSG or server-side rendering, which this project does not include. If that matters for your use case, add a prerender step or host the public pages with SSR while keeping the same API.

## 13. Testing

### Automated backend tests

```bash
cd backend
npm test
```

- Script: `node --test --test-concurrency=1 "test/*.test.js"` (the quoted glob works on Windows, macOS and Linux).
- Uses the built-in Node test runner, `mongodb-memory-server` (no local MongoDB needed; the first run downloads a MongoDB binary into a cache directory, so it needs network access once), `supertest` for HTTP and `socket.io-client` for Socket.IO tests.
- Each test file runs in its own process against its own in-memory database; no `.env` file is required.
- `globalThis.fetch` is stubbed for Resend, Turnstile and GitHub; Cloudinary's `upload_stream` / `destroy` are mocked; tests set their own environment variables.

Current suite (129 tests, all passing):

| File | Tests | Coverage |
| --- | --- | --- |
| `test/auth.test.js` | 15 | Login, cookie flags, CSRF enforcement, `/me`, logout + session revocation, password change + session invalidation, socket token, NoSQL operator and deep-payload rejection, origin guard, rate limits. |
| `test/contact.test.js` | 17 | Validation (including control-character rejection in names/subjects), honeypot, Turnstile (missing/failed), persistence-before-email, provider failure recorded without losing the message, dedupe window, inbox search/filter/read/archive/delete, retry, reply. |
| `test/resend-webhook.test.js` | 9 | Svix signature verification (missing/bad/valid), delivered/bounced/complained/failed handling, idempotent duplicates, notifications. |
| `test/cal-webhook.test.js` | 14 | HMAC verification, `BOOKING_CREATED`, `BOOKING_RESCHEDULED` (previous booking marked), `BOOKING_CANCELLED` (retained), `BOOKING_REJECTED`, duplicates, unknown events, timezone-aware responses, read-only admin access (internal note only). |
| `test/analytics.test.js` | 22 | Visitor cookie issuance/signing, event ingestion, bot & admin exclusion, dedupe, TTL/retention config, summary aggregations, live vs historical, conversion rate. |
| `test/chat.test.js` | 17 | Socket auth (visitor/admin/purpose/origin), presence allowlist/accepting state, chat start/message/reply, read flags, close/archive, delete, rate limits, per-visitor socket cap, logout and password-change socket revocation, persistence. |
| `test/upload.test.js` | 13 | Image/resume validation (MIME, extension, magic bytes, size), Cloudinary success/failure, media library listing/search/delete, active-resume deletion guard, resume upload/reset and generated PDF. |
| `test/smtp.test.js` | 2 | Nodemailer SMTP delivery through a local test SMTP server, provider metadata, and retrying a failed Resend job after switching to SMTP. |
| `test/env.test.js` | 14 | `validateEnv` required/optional rules, production checks, timezone/retention validation, email provider status/warnings. |
| `test/seo.test.js` | 2 | `robots.txt`, `sitemap.xml` and the escaped RSS 2.0 feed (`/rss.xml`) on `PUBLIC_SITE_URL`, published posts only. |
| `test/settings.test.js` | 2 | Legacy name/theme normalisation on read, fixed dark/acid-lime theme enforced on update. |
| `test/posts.test.js` | 2 | Reading-time auto-calculation on create/update, explicit overrides and validation. |

> Test count may rise as tests are added; the pass/fail summary at the end of the run is the source of truth.

### Frontend build check

```bash
cd frontend
npm run build
```

Last verified on 2026-12-26: Vite 8.4.4 build succeeds. It prints one warning that a chunk (`AdminDashboard-*.js`, containing Recharts) is larger than 500 kB after minification – this is informational, not an error; the chunk is already lazy-loaded so it never blocks the public page.

### Dependency audits

```bash
cd backend && npm audit
cd frontend && npm audit
```

Both report **0 vulnerabilities** as of the last verification. Note that Vite 8 / React Router 7 / plugin-react 6 were installed explicitly during the security upgrades (not with `--force`).

### Manual verification checklist (requires real credentials/browser)

Run after deployment or when configuring integrations:

1. `GET /api/health` returns `{ status: "ok" }`.
2. Sign in at `/admin`, confirm redirect to `/admin/dashboard`; reload keeps you signed in; logout returns to the login page.
3. Save a change in Website Settings in one tab; verify an open public tab updates without reload (`settings:update`).
4. Submit the contact form with Turnstile enabled → success screen; message appears in Contact Inbox in realtime (`inbox:new`); admin notification email arrives in `ADMIN_NOTIFICATION_EMAIL` (check Resend logs); visitor acknowledgement arrives if enabled; delivery status updates via Resend webhook.
5. Force a failure (e.g. temporarily use an invalid Resend key) → message is still saved, `emailStatus` shows failure, Retry after fixing the key sends it.
6. Send a Cal.com test webhook (`BOOKING_CREATED` etc.) from the Cal.com dashboard → appointment appears in Appointments; reschedule/cancel events update the same record; cancelled records remain.
7. Upload an image in Media Library and a PDF in Resume; confirm Cloudinary folders `portfolio/images` and `portfolio/resumes`; verify the active resume cannot be deleted from Media Library.
8. Open two browser contexts (one admin accepting chats, one visitor) → start a chat, exchange messages, close the chat and confirm the widget shows it as archived; verify the live visitor counter in Overview/Live panel.
9. Open public pages in a fresh incognito window → Visitor Analytics shows pageviews/live presence; browsing `/admin` must not add analytics events.
10. Request `/sitemap.xml`, `/robots.txt` and `/rss.xml` from the public frontend domain; `/rss.xml` should return XML (`application/rss+xml`) listing published posts.
11. View page source of `/` and confirm title/description/OG tags render after JS (note the SPA social-preview caveat in [§12](#12-seo-and-performance)).

No automated browser end-to-end tests (Playwright/Cypress) are currently included.

## 14. Deployment

Recommended topology: **backend on Render** (or any Node.js host) + **MongoDB Atlas** + **frontend on Vercel, Netlify or Cloudflare Pages**. The frontend proxies `/api`, `/uploads`, `/sitemap.xml`, `/robots.txt` and `/rss.xml` to the backend and falls back to `index.html` for SPA routes.

### 1. Database — MongoDB Atlas

1. Create a free/paid Atlas cluster and a database user.
2. Network Access: allow your backend host (or `0.0.0.0/0` if your host does not provide static egress IPs; restrict where possible).
3. Copy the connection string into `MONGODB_URI` (include the database name and URL-encoded password).
4. Note: free Atlas tiers (M0) do **not** include automatic backups — see [§15](#15-backups-and-maintenance).

### 2. Backend — Render (or similar)

- Repository root: `backend` (set Root Directory to `backend` if the host supports it).
- Build command: `npm install` (or `npm ci`).
- Start command: `npm start` (`node src/server.js`).
- Health check path: `/api/health`.
- Use Node 20.19+ / 22.12+ (Render's current Node 22 LTS is fine).
- Environment variables (at minimum):
  - `NODE_ENV=production`
  - `PORT` — usually provided by the host; the server listens on `process.env.PORT || 4000`.
  - `MONGODB_URI`
  - `JWT_SECRET` (≥ 32 chars)
  - `FRONTEND_URL=https://your-frontend-domain` (comma-separated if you have several, e.g. www + apex)
  - `PUBLIC_SITE_URL=https://your-frontend-domain`
  - `TURNSTILE_SECRET_KEY` (required in production)
  - Email: either Resend (`RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`, optional `EMAIL_REPLY_TO`, optional `RESEND_WEBHOOK_SECRET`) or SMTP (`EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`, optional `EMAIL_REPLY_TO`)
  - `CAL_WEBHOOK_SECRET`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - Optional: `GITHUB_TOKEN`, `ANALYTICS_TIMEZONE`, `ANALYTICS_RETENTION_DAYS`, `COOKIE_SAMESITE`
- **First admin account**: either set `ADMIN_PASSWORD` (≥ 10 chars) for the first deploy against an empty database, then remove it and redeploy, or use the host shell/one-off job: `npm run create-admin -- "<password>"`.
- If startup fails, the logs show the exact missing/invalid variable list from `validateEnv`.

> Note: Render's free web services may spin down after inactivity; Socket.IO clients reconnect automatically, and the email retry worker resumes when the service is back (due retries are picked up on the next minute tick).

### 3. Frontend — Vercel, Netlify or Cloudflare Pages

1. Import `frontend` as the project root.
2. Build command `npm run build`; output directory `dist`.
3. Proxy `/api`, `/uploads`, `/sitemap.xml`, `/robots.txt` and `/rss.xml` to your backend:
   - **Vercel** — edit `frontend/vercel.json` (already set to `https://portfolio-work-il4a.onrender.com`); change the target there if your backend moves. It also sets security headers.
   - **Cloudflare Pages** — the Functions in `frontend/functions/` proxy those paths to `https://portfolio-work-il4a.onrender.com` (the `/api` proxy forwards only `CF-Connecting-IP` as `X-Forwarded-For`). Set `BACKEND_ORIGIN` in the Pages project to override the target. `frontend/public/_headers` adds security headers to static responses. Pages serves `index.html` automatically for SPA routes (no `_redirects` file needed).
   - **Netlify** — add `netlify.toml` redirects for the same five paths (Netlify rewrites are separate from Cloudflare Pages) plus matching headers.
4. Environment variables (project settings — these are baked in at build time, so redeploy after changing them):
   - `VITE_API_URL` — leave **empty** to use the same-origin `/api` proxy (recommended; keeps cookies first-party and `COOKIE_SAMESITE=lax` works).
   - `VITE_SOCKET_URL=https://portfolio-work-il4a.onrender.com` — **required in production**: static hosts and Pages Functions do not proxy Socket.IO WebSockets, so the client connects directly to Render. Add every frontend origin (`https://<project>.pages.dev`, custom domain) to the backend's `FRONTEND_URL`.
   - `VITE_TURNSTILE_SITE_KEY` — public Turnstile site key.
5. Deploy, then confirm `https://your-frontend-domain/api/health` reaches the backend through the proxy.

#### Cloudflare Pages (Git integration)

1. Push this repository to GitHub.
2. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → select the repository.
3. Build settings: framework preset **React (Vite)**, root directory `frontend`, build command `npm run build`, build output directory `dist`.
4. **Settings → Variables and Secrets**: add `VITE_SOCKET_URL=https://portfolio-work-il4a.onrender.com` (and `VITE_TURNSTILE_SITE_KEY` if you use Turnstile) for Production and Preview. Optionally add `BACKEND_ORIGIN` to point the Functions at another backend.
5. **Save and Deploy**; the site will be live at `https://<project-name>.pages.dev`. Do not use dashboard **Direct Upload** when relying on the Functions — it does not deploy `functions/`; use Git integration or `npx wrangler pages deploy dist --project-name <name>` from `frontend`.
6. In Render → backend → Environment, add the Pages URL to `FRONTEND_URL` (comma-separated with any existing origins), set `PUBLIC_SITE_URL=https://<project-name>.pages.dev`, and add the Pages hostname to the Cloudflare Turnstile widget. Render redeploys after saving env changes.
7. Verify from mobile data without WARP: `/api/health`, `/api/settings`, `/uploads/projects/...`, `/sitemap.xml`, `/rss.xml`, admin login, and live chat.

#### Alternative: cross-origin API without rewrites

If you set `VITE_API_URL=https://<backend-host>` directly instead of proxying `/api`:

- Add the frontend origin(s) to backend `FRONTEND_URL`.
- Set `VITE_SOCKET_URL` as above.
- If the frontend and backend are on different **sites** (not just subdomains of the same registrable domain), browsers treat the auth/CSRF cookies as third-party; set `COOKIE_SAMESITE=none` on the backend (HTTPS required). Prefer the same-origin rewrite setup to avoid this.

### 4. Post-deploy configuration

- Add the deployed backend URLs in Resend (**Domains** + **Webhooks** → `https://<backend>/api/webhooks/resend`) and Cal.com (**Webhooks** → `https://<backend>/api/webhooks/cal`), and set their signing secrets in the backend env.
- Add your production domain(s) to Cloudflare Turnstile and use the matching site/secret keys.
- Set `PUBLIC_SITE_URL` to the public frontend URL so sitemap/robots/email links are correct.
- Run the manual checklist in [§13](#13-testing).

### 5. HTTPS and domains

Both Render and Vercel/Netlify/Cloudflare Pages provide HTTPS automatically. In production the backend sets `Secure` on its cookies, so always serve over HTTPS. If you use a custom domain, add it to `FRONTEND_URL` (and `PUBLIC_SITE_URL`).

## 15. Backups and maintenance

### Database backup

The backend includes a simple JSON export script:

```bash
cd backend
npm run backup
```

- Connects using `MONGODB_URI` from `backend/.env` (or process env) and writes every collection to `backend/backups/backup-YYYY-MM-DD.json` (the folder is gitignored).
- **Admin credentials are intentionally excluded** from the dump (`admins` collection is skipped). After restoring a backup into an empty database, create the admin again with `npm run create-admin -- "<password>"` or `ADMIN_PASSWORD`.
- The script overwrites the file for the same day if run twice.
- Run it on a schedule (cron / Task Scheduler / GitHub Actions / host cron job) for your own off-platform copies. Cloudinary-hosted files are not included in the JSON dump — keep your Cloudinary account active or export assets separately. If you are on a paid Atlas tier, its built-in continuous backups are an additional layer.

### Data retention

| Data | Retention |
| --- | --- |
| `AnalyticsEvent` documents | Auto-deleted by TTL after `ANALYTICS_RETENTION_DAYS` (default 180 days, 1–3650 allowed) |
| `VisitorSession` documents | Kept (small anonymous profile per visitor; safe to prune manually if desired) |
| `WebhookEvent`, `EmailDelivery`, `Message`, `ChatSession`, `Appointment`, content collections | Kept until deleted by an admin |
| `Event` (legacy collection from an earlier version) | Not used by the current analytics pipeline. Existing data may have a 90-day TTL; ignore or drop it |
| Logs | Structured JSON lines to stdout (request logs, errors, startup warnings); retention depends on your host's log policy |

### Updating dependencies

- Check with `npm audit` and `npm outdated` in each package; upgrade with `npm install <pkg>@<version>` and rerun backend tests + frontend build. Avoid `npm audit fix --force` unless you have reviewed breaking changes.

## 16. API overview

Base URL: `/api` (same origin via proxy/rewrite in the standard deployment). Authenticated admin routes require the `token` cookie; state-changing admin routes also require the `x-csrf-token` header matching the `csrf_token` cookie.

| Method & path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health check |
| `POST /api/auth/login` | Public (rate-limited) | `{ password }` → sets cookies, `{ ok, csrfToken }` |
| `POST /api/auth/logout` | Admin | Clears cookies |
| `GET /api/auth/me` | Admin | Session info + `csrfToken` |
| `GET /api/auth/socket-token` | Admin | Short-lived admin Socket.IO token |
| `POST /api/auth/change-password` | Admin | `{ currentPassword, newPassword }` → invalidates other sessions |
| `GET /api/settings` | Public | Public site settings |
| `PUT /api/settings` | Admin | Partial update (theme fields ignored/fixed) |
| `/api/projects`, `/api/skills`, `/api/experience`, `/api/posts`, `/api/categories`, `/api/testimonials` | Public `GET /` | List (ordered) — posts/categories expose public fields only |
| Same resources — `GET /admin/all` | Admin | All items (array without query params; paged `{ items, total, page, pages, limit }` with them) |
| Same resources — `POST /`, `PUT /:id`, `DELETE /:id`, `PUT /reorder` | Admin | CRUD + reorder (`{ ids: [...] }`); search via `?q=` |
| `POST /api/messages` | Public (rate-limited) | Contact form submission |
| `/api/messages/*` (list, unread-count, get, patch, read, archive, retry, reply, delete) | Admin | Contact Inbox |
| `POST /api/upload` | Admin | Image upload (multipart `image`, ≤ 5 MB) → `{ url, publicId, id, media }` |
| `GET /api/upload/media`, `DELETE /api/upload/media/:id` | Admin | Media Library |
| `POST /api/resume/upload`, `DELETE /api/resume/upload` | Admin | Upload / reset resume PDF |
| `GET /api/resume` | Public | Serve uploaded resume or generate PDF live |
| `GET /api/github` | Public | Cached GitHub repos + 14-day push activity |
| `GET /api/analytics/session` | Public | Issue visitor cookie + visitor socket token |
| `POST /api/analytics/events` | Public (rate-limited) | Ingest pageview / client events |
| `GET /api/analytics/summary` | Admin | Aggregated analytics for `from`..`to` |
| `GET /api/chats*`, `PATCH /api/chats/:id`, `POST /api/chats/:id/read`, `DELETE /api/chats/:id` | Admin | Live Chat management |
| `GET /api/appointments`, `/upcoming`, `/:id` | Admin | Read-only booking list/calendar data |
| `PATCH /api/appointments/:id` | Admin | Update `internalNote` only |
| `GET /api/notifications*`, `POST /api/notifications/read-all`, `PATCH /:id`, `DELETE /:id` | Admin | Notifications |
| `POST /api/webhooks/cal` | Cal.com signature | Booking webhook (raw body, `X-Cal-Signature-256`) |
| `POST /api/webhooks/resend` | Svix signature | Email delivery webhook (raw body) |
| `GET /sitemap.xml`, `GET /robots.txt` | Public (root, not `/api`) | SEO files |
| `GET /rss.xml` | Public (root, not `/api`) | RSS 2.0 feed of the latest 50 published posts |

Resource item paths: `/api/projects` (published/featured flags, slug, description, case-study fields, technologies, image, links, metrics, related skills), `/api/skills` (category, proficiency, featured, optional icon/years), `/api/experience`, `/api/posts` (published drafts, category, slug, excerpt, content, optional `seoTitle`, cover image, views), `/api/categories`, `/api/testimonials`. Public list endpoints return only published/visible items (for posts, the public list omits the long `content` field); `GET /api/posts/slug/:slug` returns one published post in full. Refer to `frontend/src/admin/resources.js` for the exact fields shown in the UI and `backend/src/validation/schemas.js` for the accepted field set.

## 17. Troubleshooting and known limits

| Symptom | Cause / fix |
| --- | --- |
| Backend exits at startup with `Invalid environment configuration: ...` | Fill the listed variables in `backend/.env` (`MONGODB_URI`, `JWT_SECRET` ≥ 32 chars, `FRONTEND_URL` in production, valid timezone/retention). |
| `No admin account exists yet` warning | Set `ADMIN_PASSWORD` once and restart, or run `npm run create-admin -- "<password>"`. |
| Contact form returns `403 Human verification failed` | Turnstile secret is missing in production, the site key does not match, or the token expired/domain mismatch. Check `TURNSTILE_SECRET_KEY` and `VITE_TURNSTILE_SITE_KEY` (rebuild frontend after changing it). |
| Contact message saved but email status is failed | Check email settings (`EMAIL_PROVIDER`): Resend needs `RESEND_API_KEY`, `EMAIL_FROM` on a verified domain, `ADMIN_NOTIFICATION_EMAIL`; SMTP needs `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`. Fix and use Retry in the inbox. The message itself is never lost. |
| Resend emails show "sent" but never become "delivered" | The Resend webhook is not configured or `RESEND_WEBHOOK_SECRET` is wrong. Verify the endpoint URL and secret. |
| Cal.com appointments do not appear | `CAL_WEBHOOK_SECRET` missing (endpoint returns `503`), webhook signature mismatch, or events not subscribed. Check backend logs for `Rejected Cal.com webhook`. |
| Uploads return `503` / Media Library says not configured | Set all three `CLOUDINARY_*` variables. |
| Live chat shows offline / dashboard realtime not updating in production | `VITE_SOCKET_URL` is not set to the backend origin, or the frontend origin is missing from backend `FRONTEND_URL`. Remember Vite env vars are build-time. |
| `403 Security token missing or invalid` on admin actions | Stale page after logout/password change or cookies blocked. Refresh the page (the SPA re-fetches `csrfToken` via `/api/auth/me`). |
| `npm test` fails on first run trying to download MongoDB | `mongodb-memory-server` downloads a MongoDB binary on first use; ensure network access and a writable cache directory, or pre-download it. |
| Build warns `Some chunks are larger than 500 kB` | Expected: the lazy admin dashboard chunk includes Recharts. It does not affect the public bundle and is not a build failure. |
| Social preview image/title wrong for `/blog/<slug>` | SPA limitation — see [§12](#12-seo-and-performance). Requires prerendering/SSR. |
| Contact form submissions rejected in production | `TURNSTILE_SECRET_KEY` is required in production; configure it and set `VITE_TURNSTILE_SITE_KEY` on the frontend. |

**Deliberate limits**

- Single admin account, no multi-user roles.
- No automated browser e2e tests; provider integrations are mocked in the automated suite.
- No SSR/prerender step, so per-page social previews are limited as described above.
- Uploads are capped at 5 MB and limited to JPEG/PNG/WEBP/GIF images (PDF for the resume).
- Live "online" analytics reflect current Socket.IO connections only, not all-time visitors; historical metrics come from aggregated events.






Integrate the contents of `rm-portfolio-content-pack/` into my existing portfolio application.

### Requirements

1. Read `PORTFOLIO-CONTENT-GUIDE.md` and `data/portfolio-content.json` before implementation.
2. Inspect the existing React, Express, MongoDB/Mongoose architecture and models. Preserve existing functionality and coding conventions.
3. Populate the portfolio with the supplied profile information, Hero introduction, About section, engineering focus, engineering philosophy, strengths, interests, skills, projects, experience and education.
4. Import the content into MongoDB using the existing Mongoose models. Resolve project skill names to actual Skill document ObjectIds.
5. Create an idempotent database seed script that prevents duplicate records and preserves existing data.
6. Create the supplied blog articles as unpublished drafts.
7. Do not publish sample testimonials as genuine endorsements. Leave them out of public content until real testimonials are provided.
8. Populate the public website sections and ensure the content is editable through the existing admin dashboard.
9. Preserve the near-black + acid-lime dark-only design throughout the public website and admin dashboard.

### Image storage — IMPORTANT

All supplied project images must be placed in the **backend `uploads` directory**, not `frontend/public`.

Use an appropriate structure:

`backend/uploads/projects/`

Copy the images from `rm-portfolio-content-pack/assets/` into that directory.

Ensure Express serves uploaded images correctly, MongoDB stores the correct accessible image paths, and React displays them correctly.

Use the existing Cloudinary integration for future images uploaded dynamically through the admin dashboard. Do not break existing upload functionality or rely on local uploads as permanent production storage.

Support both local uploaded image paths and Cloudinary URLs in the frontend.

### Final verification

Run the application and verify:
- All portfolio sections display populated content.
- Project images load correctly.
- Skills and project relationships work.
- Admin CRUD operations work.
- Blog drafts remain unpublished.
- Sample testimonials are not publicly displayed.
- Existing functionality remains intact.

Do not invent missing dates, qualifications, employment history, testimonials or project achievements. Leave unknown information editable for me to complete.

Implement the changes directly, test them and report what was completed and what still needs my input. Do not unnecessarily rewrite the existing application. Additionally enhance design again reduce border radius, on navbar add hover bg when hovering on about or contact, enhance fonts . add admin login button where it will be placed appropriately then improve or change this side in screenshoo[Image 1] 