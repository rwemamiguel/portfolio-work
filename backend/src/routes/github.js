import { Router } from 'express';
import Settings from '../models/Settings.js';
import asyncHandler from '../lib/asyncHandler.js';

const router = Router();

const CACHE_MINUTES = 10;
let cache = { key: null, time: 0, data: null };

function githubApi() {
  return process.env.GITHUB_API_URL || 'https://api.github.com';
}

function findUsername(settings) {
  if (settings.githubUsername) return settings.githubUsername;
  const match = String(settings.githubUrl || '').match(/github\.com\/([^/?#]+)/i);
  return match ? match[1] : null;
}

function githubHeaders() {
  const headers = { 'User-Agent': 'portfolio-site', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  return headers;
}

// Counts push events per day for the last 14 days (a simple commit activity strip).
function buildActivity(events) {
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    days.push({ date: date, count: 0 });
  }
  events.forEach(function (event) {
    if (!event || event.type !== 'PushEvent') return;
    const day = String(event.created_at || '').slice(0, 10);
    days.forEach(function (entry) {
      if (entry.date === day) entry.count += 1;
    });
  });
  return days;
}

// GET /api/github - repositories + recent push activity (cached in memory for 10 minutes)
router.get('/', asyncHandler(async (req, res) => {
  const settings = await Settings.getSingleton();
  const username = findUsername(settings);
  if (!username) return res.json({ username: null, repos: [], activity: [] });

  const featuredNames = Array.isArray(settings.githubFeaturedRepos) ? settings.githubFeaturedRepos : [];
  const cacheKey = username + '|' + featuredNames.join(',');
  const fresh = Date.now() - cache.time < CACHE_MINUTES * 60 * 1000;
  if (cache.data && cache.key === cacheKey && fresh) return res.json(cache.data);

  const headers = githubHeaders();
  const encoded = encodeURIComponent(username);
  let repoResponse;
  let eventResponse;
  try {
    [repoResponse, eventResponse] = await Promise.all([
      fetch(githubApi() + '/users/' + encoded + '/repos?sort=pushed&per_page=50', { headers: headers, signal: AbortSignal.timeout(8000) }),
      fetch(githubApi() + '/users/' + encoded + '/events/public?per_page=100', { headers: headers, signal: AbortSignal.timeout(8000) }),
    ]);
  } catch (err) {
    if (cache.data && cache.key === cacheKey) return res.json(cache.data);
    return res.status(502).json({ error: 'Could not reach GitHub right now.' });
  }

  if (!repoResponse.ok) {
    // GitHub unreachable or rate-limited: show the last good result if we have one.
    if (cache.data && cache.key === cacheKey) return res.json(cache.data);
    return res.status(502).json({ error: 'Could not load GitHub data right now.' });
  }

  const allRepos = await repoResponse.json().catch(function () { return []; });
  const events = eventResponse.ok ? await eventResponse.json().catch(function () { return []; }) : [];
  if (!Array.isArray(allRepos)) {
    if (cache.data && cache.key === cacheKey) return res.json(cache.data);
    return res.status(502).json({ error: 'Unexpected response from GitHub.' });
  }

  const repos = allRepos
    .filter(function (repo) { return repo && !repo.fork && !repo.archived; })
    .slice(0, 12)
    .map(function (repo) {
      return {
        name: repo.name,
        description: repo.description || '',
        url: repo.html_url,
        homepage: repo.homepage || '',
        language: repo.language || '',
        stars: repo.stargazers_count || 0,
        forks: repo.forks_count || 0,
        pushedAt: repo.pushed_at,
        featured: featuredNames.includes(repo.name),
      };
    })
    .sort(function (a, b) {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return new Date(b.pushedAt || 0) - new Date(a.pushedAt || 0);
    });

  const data = { username: username, repos: repos, activity: buildActivity(Array.isArray(events) ? events : []) };
  cache = { key: cacheKey, time: Date.now(), data: data };
  res.json(data);
}));

export default router;
