import { useNavigate } from 'react-router';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { useAuth } from '@/features/auth/context/AuthContext';
import { roleLabelMap } from '@/lib/formatters';
import { isSupabaseConfigured, SUPABASE_PROJECT_REF } from '@/lib/supabase';
import type { UserRole } from '@/types/domain.types';

const ROLE_HOME: Record<UserRole, string> = {
  student: '/aluno',
  teacher: '/professor',
  admin: '/admin',
};

export function DemoEnvironmentBanner() {
  const {
    currentUser,
    session,
    isForceError,
    setForceError,
    loginAsRole,
    simulateSessionExpiry,
    resetDemoData,
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  async function handleQuickSwitch(role: UserRole) {
    navigate('/demo', { replace: true });
    await loginAsRole(role);
    showToast({
      body: `Perfil alternado para ${roleLabelMap[role]} (Modo Demonstração).`,
      type: 'info',
    });
    navigate(ROLE_HOME[role], { replace: true });
  }

  async function handleLogout() {
    await logout();
    showToast({
      body: 'Sessão simulada encerrada.',
      type: 'info',
    });
    navigate('/');
  }

  async function handleExpireSession() {
    if (!session) {
      showToast({
        body: 'Entre em um perfil primeiro para testar a expiração de sessão.',
        type: 'info',
      });
      return;
    }
    await simulateSessionExpiry();
    navigate('/sessao-expirada');
  }

  function handleReset() {
    resetDemoData();
    showToast({
      body: 'Dados simulados restaurados ao estado inicial de demonstração.',
      type: 'info',
    });
    navigate('/');
  }

  return (
    <Section variant="muted" paddingBlock={1.5} paddingInline={3} dividers={['bottom']}>
      <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Badge
            variant={isSupabaseConfigured ? 'success' : 'warning'}
            label={isSupabaseConfigured ? 'SUPABASE' : 'DEMO'}
          />
          <Text size="xsm" weight="semibold">
            {isSupabaseConfigured
              ? `ETAPA 2 • SUPABASE CONECTADO (${SUPABASE_PROJECT_REF})`
              : 'MODO DE DEMONSTRAÇÃO - DADOS NÃO PERSISTIDOS NO BACKEND'}
          </Text>
          <Text size="xsm" color="secondary">
            {currentUser
              ? `Sessão ativa: ${currentUser.name} (${roleLabelMap[currentUser.role]})`
              : 'Visitante não autenticado'}
          </Text>
        </HStack>

        <HStack gap={1} vAlign="center" wrap="wrap">
          <Button
            size="sm"
            variant={currentUser?.role === 'student' ? 'primary' : 'secondary'}
            label="Aluno"
            onClick={() => void handleQuickSwitch('student')}
          />
          <Button
            size="sm"
            variant={currentUser?.role === 'teacher' ? 'primary' : 'secondary'}
            label="Professor"
            onClick={() => void handleQuickSwitch('teacher')}
          />
          <Button
            size="sm"
            variant={currentUser?.role === 'admin' ? 'primary' : 'secondary'}
            label="Admin"
            onClick={() => void handleQuickSwitch('admin')}
          />
          <Button
            size="sm"
            variant={isForceError ? 'destructive' : 'ghost'}
            label={isForceError ? 'Erro Forçado: ON' : 'Simular Erro'}
            onClick={() => setForceError(!isForceError)}
          />
          {currentUser && (
            <Button
              size="sm"
              variant="ghost"
              label="Expirar Sessão"
              onClick={() => void handleExpireSession()}
            />
          )}
          <Button
            size="sm"
            variant="ghost"
            label="Central Demo"
            href="/demo"
          />
          <Button
            size="sm"
            variant="ghost"
            label="Restaurar Seed"
            onClick={handleReset}
          />
          {currentUser && (
            <Button
              size="sm"
              variant="ghost"
              label="Sair"
              onClick={() => void handleLogout()}
            />
          )}
        </HStack>
      </HStack>
    </Section>
  );
}
