import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/useAuth";

export default function ProtectedRoute() {
  const { user, loading, authError, checkAuth } = useAuth();
  const location = useLocation();
  if (loading) return <p role="status">Checking session…</p>;
  if (authError) return <p role="alert">Session unavailable. <button className="btn" onClick={checkAuth}>Retry</button></p>;
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: location.pathname + location.search + location.hash }} replace />;
}
