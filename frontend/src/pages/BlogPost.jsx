import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import PageShell from '../components/PageShell.jsx';
import Markdown from '../components/Markdown.jsx';
import { BlogArticleSkeleton } from '../components/Skeleton.jsx';
import useSeo from '../lib/useSeo.js';
import { formatDate } from '../lib/format.js';
import { resolveOptimizedMediaUrl } from '../lib/media.js';
import { trackEvent } from '../lib/track.js';

export default function BlogPost() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [settings, setSettings] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | missing | error
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const trackedSlugRef = useRef('');

  useEffect(function () {
    let active = true;
    setState('loading');
    setLoadError('');
    setPost(null);
    api.getPost(slug)
      .then(function (data) {
        if (!active) return;
        setPost(data);
        setState('ready');
      })
      .catch(function (err) {
        if (!active) return;
        if (err && err.status === 404) {
          setState('missing');
        } else {
          setLoadError((err && err.message) || 'Could not load this article.');
          setState('error');
        }
      });
    return function () { active = false; };
  }, [slug, attempt]);

  useEffect(function () {
    api.getSettings().then(setSettings).catch(function () {});
  }, []);

  // Count one real view per post load (guarded so re-renders never double count).
  useEffect(function () {
    if (state !== 'ready' || !post || !post.id) return;
    const key = post.id;
    if (trackedSlugRef.current === key) return;
    trackedSlugRef.current = key;
    trackEvent({ type: 'blog_view', postId: post.id, path: '/blog/' + post.slug });
  }, [state, post]);

  // Each post gets its own title, description and share image.
  useSeo({
    title: post
      ? (post.seoTitle || post.title + (settings?.fullName ? ' | ' + settings.fullName : ''))
      : (state === 'missing' ? 'Post not found' : state === 'error' ? 'Article unavailable' : undefined),
    description: post ? (post.seoDescription || post.excerpt || settings?.tagline || '') : undefined,
    image: post ? (post.coverImage || settings?.seoImage || settings?.photoUrl) : undefined,
    type: 'article',
    siteName: settings?.fullName,
    path: '/blog/' + slug,
    noindex: state === 'missing',
  });

  const tags = Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];

  return (
    <PageShell>
      {state === 'loading' && <BlogArticleSkeleton />}

      {state === 'missing' && (
        <div className="animate-enter rounded-3xl border border-dashed border-white/15 bg-surface-1/60 px-6 py-14 text-center">
          <p className="eyebrow">404</p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-whitish">Post not found</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-lightgrey">
            This article may have been unpublished, or the link is incorrect.
          </p>
          <Link to="/blog" className="btn-secondary btn-xs mt-6">&larr; All articles</Link>
        </div>
      )}

      {state === 'error' && (
        <div role="alert" className="animate-enter rounded-3xl border border-error/25 bg-error/5 px-6 py-14 text-center">
          <p className="eyebrow">Connection problem</p>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-whitish">Couldn&apos;t load this article</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-lightgrey">
            {loadError} The post is still there — this is usually a temporary network or server issue.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button type="button" className="btn-primary btn-xs" onClick={function () { setAttempt(function (n) { return n + 1; }); }}>
              Try again
            </button>
            <Link to="/blog" className="btn-secondary btn-xs">&larr; All articles</Link>
          </div>
        </div>
      )}

      {state === 'ready' && post && (
        <article className="animate-enter">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">{formatDate(post.publishedAt)}</span>
            {post.readingTime && <span className="chip">{post.readingTime} min read</span>}
          </div>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-tight text-whitish sm:text-5xl">{post.title}</h1>
          {post.excerpt && <p className="mt-5 max-w-2xl text-base leading-7 text-lightgrey">{post.excerpt}</p>}
          {tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {tags.map(function (tag) {
                return (
                  <span key={tag} className="chip">
                    {tag}
                  </span>
                );
              })}
            </div>
          )}
          {post.coverImage && (
            <div className="mt-9 overflow-hidden rounded-3xl border border-secondgrey/80 bg-surface-0 shadow-soft">
              <img
                src={resolveOptimizedMediaUrl(post.coverImage, 1200)}
                alt=""
                loading="lazy"
                decoding="async"
                className="w-full object-cover"
              />
            </div>
          )}
          <div className="mt-10"><Markdown text={post.content} /></div>
          <div className="mt-12 border-t border-secondgrey/70 pt-8">
            <Link to="/blog" className="btn-secondary btn-xs">&larr; All articles</Link>
          </div>
        </article>
      )}
    </PageShell>
  );
}
