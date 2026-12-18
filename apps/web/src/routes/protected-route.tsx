import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { LoadingState } from '@/components/loading-state';
import { PageError } from '@/components/page-error';
import type { UserRole } from '@/types/auth';

function landingForRole(role: UserRole) {
  if (role === 'SELLER') return '/seller/dashboard';
  if (role === 'ADMIN') return '/admin/dashboard';
  return '/account';
}

export function ProtectedRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const auth = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (auth.status === 'unknown') return <LoadingState label="Checking your session…" />;
  if (auth.status === 'error') return <PageError title="Session status is unavailable" message="Check your connection and reload this view." />;
  if (auth.status !== 'authenticated' || !auth.user) {
    return <Navigate to="/login" replace state={{ from: location, loginRole: allowedRoles[0] }} />;
  }
  if (!allowedRoles.includes(auth.user.role)) return <Navigate to={landingForRole(auth.user.role)} replace />;
  return <Outlet />;
}
