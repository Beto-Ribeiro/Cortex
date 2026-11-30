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

/**
 * Controle visual de rotas por perfil (ETAPA 1 - SOMENTE UX DE DEMONSTRACAO).
 * PLANEJADO PARA A ETAPA 2: seguranca real com Supabase Auth e politicas RLS.
 */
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

  if (session?.isExpired) {
    return (
      <Navigate
        to={`/sessao-expirada?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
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
