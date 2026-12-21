import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import InitialLoader from '../components/InitialLoader.jsx';

// UX gate only - the real protection is the server rejecting requests without a valid cookie.
export default function ProtectedRoute({ children }) {
  const { isLoggedIn, checking } = useAuth();
  if (checking) {
    return <InitialLoader label="Checking session" subtitle="Verifying your admin session" />;
  }
  if (!isLoggedIn) return <Navigate to="/admin" replace />;
  return children;
}
