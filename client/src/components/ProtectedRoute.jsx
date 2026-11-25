import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

// <ProtectedRoute roles={['owner']} /> wraps child routes.
// Not logged in -> /login. Wrong role -> back to dashboard.
// (The server still enforces roles; this is only for a better UX.)
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}