import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import PageShell from '../components/PageShell.jsx';
import { PostCard } from '../components/BlogSection.jsx';
import { BlogGridSkeleton } from '../components/Skeleton.jsx';
import useSeo from '../lib/useSeo.js';

function postTags(post) {
  return Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];
}

export default function BlogIndex() {
  const [posts, setPosts] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [tag, setTag] = useState('All');

  useEffect(function () {
    let active = true;
    api.getPosts()
      .then(function (data) { if (active) setPosts(Array.isArray(data) ? data : []); })
      .catch(function (err) {
        if (!active) return;
        setPosts([]);
        setLoadError(err.message || 'Could not load posts.');
      });
    api.getSettings().then(function (data) { if (active) setSettings(data); }).catch(function () {});
    return function () { active = false; };
  }, []);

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
  const visible = (posts || []).filter(function (post) {
    return activeTag === 'All' || postTags(post).indexOf(activeTag) !== -1;
  });

  return (
    <PageShell>
      <div className="animate-enter">
        <p className="eyebrow">Writing</p>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">Blog</h1>
        {settings?.blogIntro && (
          <p className="mt-4 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{settings.blogIntro}</p>
        )}
      </div>

      {tags.length > 2 && (
        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter posts by tag">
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

      {loadError && (
        <p role="alert" className="mt-8 rounded-xl border border-error/25 bg-error/5 px-4 py-3 font-mono text-xs leading-5 text-error">{loadError}</p>
      )}

      {posts === null ? (
        <BlogGridSkeleton count={4} />
      ) : visible.length === 0 ? (
        <p className="mt-10 rounded-3xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-14 text-center text-sm text-lightgrey">
          {activeTag === 'All' ? 'No articles published yet.' : 'No articles use the ' + activeTag + ' tag yet.'}
        </p>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {visible.map(function (post) { return <PostCard key={post.id} post={post} />; })}
        </div>
      )}
    </PageShell>
  );
}
