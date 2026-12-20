import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

// Simple frame for the blog pages: logo on the left, a way back on the right.
export default function PageShell({ children }) {
  return (
    <div className="min-h-screen bg-slate">
      <header className="border-b border-secondgrey">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link to="/"><Logo /></Link>
          <Link to="/" className="font-mono text-xs text-lightgrey transition-colors hover:text-orange">&larr; Back to portfolio</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-16">{children}</main>
    </div>
  );
}
