import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../autenticator/useAuth';

export default function AdminRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Carregando...</div>;
  }

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}