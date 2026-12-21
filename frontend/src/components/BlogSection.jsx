import { Link } from 'react-router-dom';
import { formatDate } from '../lib/format.js';
import { resolveOptimizedMediaUrl } from '../lib/media.js';

export function PostCard({ post }) {
  const tags = Array.isArray(post.tags) ? post.tags : [];
  return (
    <Link
      to={'/blog/' + post.slug}
      className="group card-hover flex flex-col overflow-hidden rounded-3xl border border-secondgrey/80 bg-white/95 shadow-card backdrop-blur"
    >
      {post.coverImage && (
        <div className="h-40 shrink-0 overflow-hidden border-b border-secondgrey/70 bg-gradient-to-br from-mint-soft to-surface-0">
          <img
            src={resolveOptimizedMediaUrl(post.coverImage, 700)}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-teal-deep">{formatDate(post.publishedAt)}</p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight text-whitish transition-colors group-hover:text-teal-deep">{post.title}</h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-lightgrey">{post.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <div className="flex flex-wrap gap-1.5">
            {tags.slice(0, 3).map(function (tag) {
              return (
                <span key={tag} className="rounded-full border border-secondgrey/80 bg-surface-0 px-2.5 py-0.5 font-mono text-[9px] text-lightgrey">
                  {tag}
                </span>
              );
            })}
          </div>
          <span className="shrink-0 rounded-full border border-teal/15 bg-mint-soft/70 px-3 py-1 font-mono text-[10px] text-teal-deep transition-all duration-300 group-hover:border-teal/40 group-hover:bg-white">
            Read &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}

// Homepage blog preview. `posts` comes from PublicSite; the section is hidden when empty.
export default function BlogSection({ posts, settings }) {
  const list = Array.isArray(posts) ? posts : [];
  if (list.length === 0) return null;

  const visible = list.slice(0, 6);
  const intro = settings?.blogIntro || '';

  return (
    <section id="blog" className="border-t border-secondgrey/70">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-teal-deep px-2 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white shadow-[0_8px_18px_-10px_rgba(17,94,89,0.9)]">
                07
              </span>
              <span className="h-px w-10 bg-gradient-to-r from-teal/50 to-transparent" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Writing</span>
            </div>

            <h2 className="reveal font-display text-4xl font-semibold tracking-tight text-whitish sm:text-5xl">Blog</h2>

            {intro && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{intro}</p>}
          </div>

          <Link to="/blog" className="btn-secondary">
            All articles &rarr;
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(function (post) {
            return <PostCard key={post.id} post={post} />;
          })}
        </div>
      </div>
    </section>
  );
}
