import { Link } from 'react-router-dom';
import { formatDate } from '../lib/format.js';
import { optimizeImage } from '../lib/images.js';

export function PostCard({ post }) {
  const tags = Array.isArray(post.tags) ? post.tags : [];
  return (
    <Link
      to={'/blog/' + post.slug}
      className="group flex flex-col border border-secondgrey bg-surface-1 transition-all duration-300 hover:-translate-y-0.5 hover:border-teal/40 hover:shadow-card"
    >
      {post.coverImage && (
        <div className="h-40 overflow-hidden border-b border-secondgrey bg-surface-0">
          <img
            src={optimizeImage(post.coverImage, 700)}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-teal-deep">{formatDate(post.publishedAt)}</p>
        <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-whitish group-hover:text-teal-deep">{post.title}</h3>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-lightgrey">{post.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <div className="flex flex-wrap gap-1.5">
            {tags.slice(0, 3).map(function (tag) {
              return (
                <span key={tag} className="border border-secondgrey px-2 py-0.5 font-mono text-[9px] text-lightgrey">
                  {tag}
                </span>
              );
            })}
          </div>
          <span className="shrink-0 font-mono text-[10px] text-teal transition-transform duration-300 group-hover:translate-x-0.5">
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
    <section id="blog" className="border-t border-secondgrey">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-5 flex items-center gap-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-teal">07</span>
              <span className="h-px w-12 bg-secondgrey" />
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-lightgrey">Writing</span>
            </div>

            <h2 className="reveal font-display text-4xl font-semibold text-whitish sm:text-5xl">Blog</h2>

            {intro && <p className="mt-5 max-w-2xl text-sm leading-7 text-lightgrey sm:text-base">{intro}</p>}
          </div>

          <Link to="/blog" className="border border-secondgrey bg-surface-1 px-4 py-2 font-mono text-xs text-teal-deep transition-colors hover:border-teal hover:bg-surface-2">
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
