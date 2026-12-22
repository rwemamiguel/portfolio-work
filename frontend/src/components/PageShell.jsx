import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

// Simple frame for the blog pages: logo on the left, a way back on the right.
export default function PageShell({ children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0 bg-grid-soft opacity-50 [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_70%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 -z-0 h-96 w-96 rounded-full bg-acid/[0.08] blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-1/2 -z-0 h-80 w-80 rounded-full bg-white/[0.03] blur-[110px]" />

      <header className="relative z-10 border-b border-white/[0.07] bg-[#08090C]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" aria-label="Home" className="rounded-lg transition-transform duration-300 hover:scale-[1.02]">
            <Logo size={30} />
          </Link>
          <Link to="/" className="btn-secondary btn-xs">
            &larr; Back to portfolio
          </Link>
        </div>
      </header>
      <main className="relative z-10 mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">{children}</main>
    </div>
  );
}
