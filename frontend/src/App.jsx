import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './admin/ProtectedRoute.jsx';
import LiveTracker from './components/LiveTracker.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import useSeo from './lib/useSeo.js';
import PageShell from './components/PageShell.jsx';

// Route-level code splitting keeps the public landing page light; the admin dashboard
// (with charts and calendar views) and the blog only load when opened.
const PublicSite = lazy(function () { return import('./pages/PublicSite.jsx'); });
const BlogIndex = lazy(function () { return import('./pages/BlogIndex.jsx'); });
const BlogPost = lazy(function () { return import('./pages/BlogPost.jsx'); });
const AdminLogin = lazy(function () { return import('./admin/AdminLogin.jsx'); });
const AdminDashboard = lazy(function () { return import('./admin/AdminDashboard.jsx'); });

function Loading() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate font-mono text-xs text-lightgrey" role="status">
      Loading...
    </div>
  );
}

function NotFound() {
  useSeo({ title: 'Page not found', description: 'The page you requested does not exist.', noindex: true });
  return (
    <PageShell>
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-whitish">Page not found</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-lightgrey">
        The page you requested does not exist or has moved.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/" className="btn-primary">Back to the portfolio</Link>
        <Link to="/blog" className="btn-secondary">Read the blog</Link>
      </div>
    </PageShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LiveTracker />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<PublicSite />} />
            <Route path="/blog" element={<BlogIndex />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/admin" element={<AdminLogin />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <ChatWidget />
      </AuthProvider>
    </BrowserRouter>
  );
}
