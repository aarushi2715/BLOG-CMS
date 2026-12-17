import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Checking session...</div>;
  }

  return user
    ? <Outlet />
    : <Navigate to="/admin/login" replace />;
};

export default ProtectedRoute;