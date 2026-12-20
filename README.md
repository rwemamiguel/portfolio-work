# Portfolio - React + Express + MongoDB

Public portfolio plus a private admin dashboard. Everything on the site is edited in the
browser (no code changes, no redeploys).

**What is in this version**

- MongoDB (Mongoose) instead of MySQL
- Login with a JWT stored in an **HTTP-only cookie** (JavaScript can never read it)
- Admin: add / edit / delete / **reorder** projects, skills, experience, testimonials; blog posts with
  drafts; contact **inbox**; settings incl. the **live status badge**
- **Real time (Socket.io):** live visitor counter, pages being viewed, click tracking on project links and the
  resume, a **live chat** widget (you reply from the dashboard), instant pop-up notifications for new chats and
  contact messages, and status / theme changes that reach open browsers without a refresh
- **Theme customizer:** default dark or light mode and the accent colour (Settings -> Theme), with live preview
- Public site: Hero, About, **Experience**, Projects, Skills, **GitHub activity**, Testimonials, **Blog**,
  Contact with a real **message form**
- PDF resume generated from your database (`/api/resume`)
- Page titles / descriptions / share-image tags per page and per blog post; lazy-loaded, auto-resized images
- Project images stored on Cloudinary

---

## 1. Run it on your computer

### MongoDB Atlas (free database)
1. Create a free account at mongodb.com/atlas and create a free cluster.
2. **Database Access** -> add a database user (username + password).
3. **Network Access** -> add `0.0.0.0/0` (Render's addresses change, so a fixed list does not work).
4. **Connect -> Drivers** -> copy the connection string and put your password in it.

### Backend
```bash
cd backend
npm install
cp .env.example .env        # then fill it in (MONGODB_URI, JWT_SECRET, ADMIN_PASSWORD at least)
npm run dev
```
On the first start with an empty database the server creates your admin login from `ADMIN_PASSWORD`.
Forgot the password later? `npm run create-admin -- newPassword`.

### Frontend
```bash
cd frontend
npm install
cp .env.example .env        # leave it as is
npm run dev
```
Open http://localhost:5173 - log in through the small dot in the footer (or go to `/admin`).
In development Vite forwards `/api` to the backend, so the cookie works without any CORS settings.

### Bring your old MySQL content across (optional, once)
Add `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` to `backend/.env`, then
`npm run import-mysql`. It copies skills, projects, testimonials and settings. Project images are not
copied (they lived on your disk) - re-upload them in the admin panel.

### Cloudinary (project images)
Create a free account at cloudinary.com, copy **Cloud name / API key / API secret** from the dashboard into the
three `CLOUDINARY_` lines in `backend/.env`. Until then, uploads show a clear "not set up" message.

---

## 2. Put it online (free)

### Backend on Render
1. New -> **Web Service**, connect your GitHub repo.
2. **Root Directory:** `backend` - **Build Command:** `npm install` - **Start Command:** `npm start`
3. **Health Check Path:** `/api/health`
4. Environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (48+ random characters),
   `ADMIN_PASSWORD`, `FRONTEND_URL` (your Vercel address, e.g. `https://yourname.vercel.app`),
   the three `CLOUDINARY_` values, optional `GITHUB_TOKEN`.
5. Deploy and note the address, e.g. `https://my-portfolio-api.onrender.com`.

### Frontend on Vercel
1. Open `frontend/vercel.json` and replace `YOUR-BACKEND-NAME.onrender.com` with your Render address. Commit + push.
2. Vercel -> New Project -> import the repo -> **Root Directory:** `frontend` -> Deploy.
3. Netlify instead? Edit `frontend/public/_redirects` the same way. The file `vercel.json` is ignored there.

4. **Live features need one more setting.** Vercel and Netlify cannot forward WebSockets, so the live
   connection goes straight to Render. In Vercel -> Settings -> Environment Variables add
   `VITE_SOCKET_URL` = your Render address (`https://my-portfolio-api.onrender.com`) and redeploy.
   On Render, `FRONTEND_URL` must contain your Vercel address exactly (it is also the socket allow-list).
   Without `VITE_SOCKET_URL` the site still works; only the live features are off.

**Why `/api` goes through Vercel:** the rewrite makes the browser see one single address, so the login
cookie is a normal first-party cookie. Safari and other privacy-focused browsers block cookies set by a
*different* site, which would randomly break admin login if the browser talked to Render directly.

### How the live features behave
- **Chat is open only while a dashboard tab is open and accepting chats** (Live chat -> "Go offline for chat"
  switches it off). Otherwise the widget tells visitors to use the contact form. Conversations are saved, so a
  visitor who comes back finds the history.
- Visitor counts are people connected right now. Page views and clicks are also stored (one tiny record each) and
  deleted automatically after 90 days, which keeps the free 512 MB database from filling up.
- Desktop notifications: Overview -> "Enable desktop alerts" (your browser asks for permission).

### Free-tier behaviour to expect
- **Render sleeps** after ~15 minutes without traffic; the first request afterwards takes 30-60 seconds, and
  open live connections drop (they reconnect by themselves when the server wakes).
  A free uptime pinger (UptimeRobot, cron-job.org) hitting `/api/health` every 10 minutes avoids that.
- **Atlas free has no backups.** Run `npm run backup` (in `backend`) before big edits. It saves a JSON file
  into `backend/backups/`.

---

## 3. Notes

- **Blog posts** are written in simple markdown: `## heading`, `- list`, `1. list`, `> quote`, ``` code ```,
  `**bold**`, `[text](https://link)`. Drafts stay hidden until you tick *Published*.
- **GitHub section** appears automatically once your GitHub link is in Settings. Results are cached for 10
  minutes. GitHub's normal API cannot return "pinned" repositories, so it shows your most recently pushed ones.
- **Resume PDF**: edit your data in the admin panel; the PDF always reflects the current content.
- **SEO limits:** titles and descriptions are set by JavaScript. Google and Bing run JavaScript and read them.
  Link previews in WhatsApp / LinkedIn / Facebook usually do not, so those show the generic tags from
  `index.html`. Fixing that needs server-side rendering or a prerender service - say so if you want it.
- **Theme:** Settings -> Theme. Mode and accent preview instantly while you choose; press Save to publish.
  New visitors get the saved theme on first paint (it is cached in their browser after the first visit).
- **Security:** login attempts are limited to 10 per 15 minutes; the contact form is limited to 5 messages
  per hour per visitor and has a hidden bot trap; uploads accept images only, max 5 MB; chat messages are limited
  to 8 per 10 seconds per visitor and 1000 characters; the dashboard's live connection needs a 60-second pass
  that only a logged-in admin can request.
