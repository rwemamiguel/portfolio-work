import { Link } from 'react-router-dom';
import { formatDate } from '../lib/format.js';
import { resolveOptimizedMediaUrl } from '../lib/media.js';

export function PostCard({ post }) {
  const tags = Array.isArray(post.tags) ? post.tags : [];
  return (
    <Link
      to={'/blog/' + post.slug}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#101114] shadow-card transition-all duration-300 ease-smooth hover:-translate-y-1 hover:border-acid/40 hover:shadow-lift"
    >
      {post.coverImage && (
        <div className="h-40 shrink-0 overflow-hidden border-b border-white/[0.07] bg-gradient-to-br from-surface-2 to-surface-0">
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
        <p className="flex flex-wrap items-center gap-x-2 font-mono text-[10px] uppercase tracking-[0.16em] text-acid">
          <span>{formatDate(post.publishedAt)}</span>
          {Number(post.readingTime) > 0 && (
            <>
              <span aria-hidden="true" className="text-neutral-600">&middot;</span>
              <span className="normal-case tracking-[0.08em] text-neutral-400">{post.readingTime} min read</span>
            </>
          )}
        </p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-snug tracking-tight text-white transition-colors group-hover:text-acid">{post.title}</h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-lightgrey">{post.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <div className="flex flex-wrap gap-1.5">
            {tags.slice(0, 3).map(function (tag) {
              return (
                <span key={tag} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] text-neutral-400">
                  {tag}
                </span>
              );
            })}
          </div>
          <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-neutral-300 transition-all duration-300 group-hover:border-acid group-hover:bg-acid group-hover:text-black">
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
    <section id="blog" className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-acid">
              <span aria-hidden="true" className="h-px w-6 bg-acid/70" />
              Writing
            </p>
            <h2 className="reveal mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Blog</h2>
            {intro && <p className="mt-4 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{intro}</p>}
          </div>

          <Link to="/blog" className="btn-secondary">
            All articles &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(function (post) {
            return <PostCard key={post.id} post={post} />;
          })}
        </div>
      </div>
    </section>
  );
}
