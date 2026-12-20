import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// UX gate only - the real protection is the server rejecting requests without a valid cookie.
export default function ProtectedRoute({ children }) {
  const { isLoggedIn, checking } = useAuth();
  if (checking) {
    return <div className="grid min-h-screen place-items-center font-mono text-xs text-lightgrey">Checking session...</div>;
  }
  if (!isLoggedIn) return <Navigate to="/admin" replace />;
  return children;
}
