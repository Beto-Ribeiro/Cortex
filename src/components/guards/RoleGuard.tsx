import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Center } from '@astryxdesign/core/Center';
import { Spinner } from '@astryxdesign/core/Spinner';
import { useAuth } from '@/features/auth/context/AuthContext';
import type { UserRole } from '@/types/domain.types';

export interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { session, currentUser, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading || (session && !currentUser)) {
    return (
      <Center minHeight={300}>
        <Spinner size="lg" />
      </Center>
    );
  }

  if (!session || !currentUser) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  if (currentUser.status === 'suspended') {
    return <Navigate to="/acesso-negado" replace />;
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return (
      <Navigate
        to="/acesso-negado"
        state={{
          requiredRoles: allowedRoles,
          attemptedPath: location.pathname,
        }}
        replace
      />
    );
  }

  return <>{children}</>;
}
