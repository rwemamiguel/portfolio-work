import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import PageShell from '../components/PageShell.jsx';
import { PostCard } from '../components/BlogSection.jsx';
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
      <p className="eyebrow">Writing</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-whitish sm:text-5xl">Blog</h1>
      {settings?.blogIntro && (
        <p className="mt-4 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{settings.blogIntro}</p>
      )}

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
                  'border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ' +
                  (active
                    ? 'border-teal bg-teal text-white'
                    : 'border-secondgrey bg-white text-lightgrey hover:border-teal/50 hover:text-whitish')
                }
              >
                {t}
              </button>
            );
          })}
        </div>
      )}

      {loadError && (
        <p role="alert" className="mt-8 border border-error/30 bg-error/5 px-4 py-3 font-mono text-xs text-error">{loadError}</p>
      )}

      {posts === null ? (
        <p className="mt-10 font-mono text-xs text-lightgrey">Loading articles...</p>
      ) : visible.length === 0 ? (
        <p className="mt-10 border border-dashed border-secondgrey bg-white px-6 py-12 text-center text-sm text-lightgrey">
          {activeTag === 'All' ? 'No articles published yet.' : 'No articles use the ' + activeTag + ' tag yet.'}
        </p>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {visible.map(function (post) { return <PostCard key={post.id} post={post} />; })}
        </div>
      )}
    </PageShell>
  );
}
