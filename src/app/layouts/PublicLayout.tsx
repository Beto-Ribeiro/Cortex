import { Outlet, useLocation } from 'react-router';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { TopNav, TopNavItem } from '@astryxdesign/core/TopNav';
import { VStack } from '@astryxdesign/core/VStack';
import { CortexLogo } from '@/components/common/CortexLogo';
import { DemoEnvironmentBanner } from '@/components/common/DemoEnvironmentBanner';
import { useAuth } from '@/features/auth/context/AuthContext';
import type { UserRole } from '@/types/domain.types';

const ROLE_DASHBOARD_MAP: Record<UserRole, { label: string; href: string }> = {
  student: { label: 'Área do Aluno', href: '/aluno' },
  teacher: { label: 'Área do Professor', href: '/professor' },
  admin: { label: 'Área Admin', href: '/admin' },
};

export function PublicLayout() {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();
  const panelLink = currentUser ? ROLE_DASHBOARD_MAP[currentUser.role] : null;

  return (
    <AppShell
      height="auto"
      variant="elevated"
      banner={<DemoEnvironmentBanner />}
      topNav={
        <TopNav
          label="Navegação principal"
          heading={
            <Link href="/" label="Cortex — Página inicial">
              <CortexLogo size="md" />
            </Link>
          }
          startContent={
            <>
              <TopNavItem label="Início" href="/" isSelected={pathname === '/'} />
              <TopNavItem
                label="Catálogo"
                href="/catalogo"
                isSelected={pathname.startsWith('/catalogo') || pathname.startsWith('/cursos')}
              />
              <TopNavItem
                label="Categorias"
                href="/categorias"
                isSelected={pathname.startsWith('/categorias')}
              />
              <TopNavItem label="Sobre" href="/sobre" isSelected={pathname === '/sobre'} />
              <TopNavItem label="Contato" href="/contato" isSelected={pathname === '/contato'} />
              <TopNavItem label="Modo Demo" href="/demo" isSelected={pathname === '/demo'} />
            </>
          }
          endContent={
            <HStack gap={2} vAlign="center">
              {panelLink ? (
                <Button size="sm" variant="primary" label={panelLink.label} href={panelLink.href} />
              ) : (
                <>
                  <Button size="sm" variant="secondary" label="Entrar" href="/login" />
                  <Button size="sm" variant="primary" label="Criar Conta" href="/cadastro" />
                </>
              )}
            </HStack>
          }
        />
      }
    >
      <VStack gap={6} minHeight="75dvh" vAlign="between">
        <Section variant="transparent" paddingBlock={4} paddingInline={4} maxWidth={1280} width="100%">
          <Outlet />
        </Section>

        <Section variant="muted" paddingBlock={5} paddingInline={4} dividers={['top']}>
          <VStack gap={3} maxWidth={1280}>
            <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
              <HStack gap={3} vAlign="center">
                <CortexLogo size="sm" />
                <Text size="sm" color="secondary">
                  Plataforma Educacional — Etapa 1 (Frontend em Demonstração)
                </Text>
              </HStack>
              <HStack gap={4} wrap="wrap">
                <Link href="/catalogo" size="sm">
                  Catálogo
                </Link>
                <Link href="/sobre" size="sm">
                  Sobre
                </Link>
                <Link href="/contato" size="sm">
                  Suporte
                </Link>
                <Link href="/termos" size="sm">
                  Termos de Uso
                </Link>
                <Link href="/privacidade" size="sm">
                  Privacidade
                </Link>
                <Link href="/demo" size="sm">
                  Central Demo
                </Link>
              </HStack>
            </HStack>
            <Divider />
            <Text size="xsm" color="secondary">
              MODO DE DEMONSTRAÇÃO - DADOS NÃO PERSISTIDOS NO BACKEND. Integração Supabase planejada exclusivamente para a Etapa 2.
            </Text>
          </VStack>
        </Section>
      </VStack>
    </AppShell>
  );
}
