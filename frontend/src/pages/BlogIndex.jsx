import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import PageShell from '../components/PageShell.jsx';
import { PostCard } from '../components/BlogSection.jsx';
import { BlogGridSkeleton } from '../components/Skeleton.jsx';
import useSeo from '../lib/useSeo.js';

function postTags(post) {
  return Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];
}

function searchText(post) {
  return [
    post && post.title,
    post && post.excerpt,
    post && post.category,
    postTags(post).join(' '),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export default function BlogIndex() {
  const [posts, setPosts] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [tag, setTag] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(function () {
    let active = true;
    setLoadError('');
    setPosts(null);
    api.getPosts()
      .then(function (data) { if (active) setPosts(Array.isArray(data) ? data : []); })
      .catch(function (err) {
        if (!active) return;
        setPosts([]);
        setLoadError(err.message || 'Could not load posts.');
      });
    api.getSettings().then(function (data) { if (active) setSettings(data); }).catch(function () {});
    return function () { active = false; };
  }, [attempt]);

  useSeo({
    title: 'Blog' + (settings?.fullName ? ' | ' + settings.fullName : ''),
    description: settings?.blogIntro || settings?.seoDescription || settings?.tagline || 'Articles and notes on software engineering.',
    image: settings?.seoImage || settings?.photoUrl,
    siteName: settings?.fullName,
    path: '/blog',
  });

  const tags = useMemo(function () {
    const list = ['All'];
    (posts || []).forEach(function (post) {
      postTags(post).forEach(function (t) { if (list.indexOf(t) === -1) list.push(t); });
    });
    return list;
  }, [posts]);

  // If the active tag disappears (posts reloaded), fall back to showing everything.
  const activeTag = tags.indexOf(tag) !== -1 ? tag : 'All';
  const needle = query.trim().toLowerCase();
  const visible = (posts || []).filter(function (post) {
    if (activeTag !== 'All' && postTags(post).indexOf(activeTag) === -1) return false;
    if (needle && searchText(post).indexOf(needle) === -1) return false;
    return true;
  });
  const hasFilter = activeTag !== 'All' || needle !== '';

  function clearFilters() {
    setTag('All');
    setQuery('');
  }

  return (
    <PageShell>
      <div className="animate-enter">
        <p className="eyebrow">Writing</p>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">Blog</h1>
        {settings?.blogIntro && (
          <p className="mt-4 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{settings.blogIntro}</p>
        )}
      </div>

      {posts && posts.length > 0 && (
        <div className="mt-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="blog-search" className="sr-only">Search articles</label>
              <input
                id="blog-search"
                type="search"
                value={query}
                onChange={function (e) { setQuery(e.target.value); }}
                placeholder="Search articles, tags or topics..."
                className="input-sm w-full pr-9"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={function () { setQuery(''); }}
                  className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-lightgrey transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  &times;
                </button>
              )}
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-lightgrey" aria-live="polite">
              Showing {visible.length} of {posts.length} {posts.length === 1 ? 'article' : 'articles'}
              {hasFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-3 normal-case tracking-normal text-acid underline decoration-acid/40 underline-offset-4 transition-colors hover:text-white"
                >
                  Clear filters
                </button>
              )}
            </p>
          </div>

          {tags.length > 2 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter posts by tag">
              {tags.map(function (t) {
                const active = activeTag === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={function () { setTag(t); }}
                    className={
                      'rounded-full border px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-all duration-200 ' +
                      (active
                        ? 'border-acid bg-acid text-black shadow-[0_10px_20px_-14px_rgba(198,244,50,0.55)]'
                        : 'border-white/10 bg-white/[0.03] text-lightgrey hover:-translate-y-0.5 hover:border-acid/40 hover:text-acid')
                    }
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {loadError && (
        <div role="alert" className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">
          <span>{loadError}</span>
          <button type="button" className="btn-secondary btn-xs" onClick={function () { setAttempt(function (n) { return n + 1; }); }}>
            Try again
          </button>
        </div>
      )}

      {posts === null ? (
        <BlogGridSkeleton count={4} />
      ) : loadError && posts.length === 0 ? null : visible.length === 0 ? (
        <p className="mt-10 rounded-3xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-14 text-center text-sm leading-6 text-lightgrey">
          {posts.length === 0
            ? 'No articles published yet.'
            : needle
              ? 'No articles match \u201c' + query.trim() + '\u201d' + (activeTag !== 'All' ? ' in ' + activeTag : '') + '. Try a different search or clear the filters.'
              : 'No articles use the ' + activeTag + ' tag yet.'}
        </p>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {visible.map(function (post) { return <PostCard key={post.id} post={post} />; })}
        </div>
      )}
    </PageShell>
  );
}
