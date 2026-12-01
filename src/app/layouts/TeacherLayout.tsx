import { Outlet, useLocation } from 'react-router';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { TopNav, TopNavItem } from '@astryxdesign/core/TopNav';
import { CortexLogo } from '@/components/common/CortexLogo';
import { PlatformMaintenanceBanner } from '@/components/common/PlatformMaintenanceBanner';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/features/auth/context/AuthContext';

export function TeacherLayout() {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowedRoles={['teacher']}>
      <AppShell
        height="fill"
        variant="elevated"
        contentPadding={4}
        banner={<PlatformMaintenanceBanner />}
        topNav={
          <TopNav
            label="Navegação do professor"
            heading={
              <Link href="/" label="Cortex — Início">
                <CortexLogo size="md" />
              </Link>
            }
            startContent={
              <>
                <TopNavItem label="Catálogo Público" href="/catalogo" />
                <TopNavItem
                  label="Estúdio Docente"
                  href="/professor"
                  isSelected={pathname.startsWith('/professor')}
                />
              </>
            }
            endContent={
              <HStack gap={2} vAlign="center">
                <Button size="sm" variant="primary" label="Novo Curso" href="/professor/cursos/novo" />
                <Avatar name={currentUser?.name ?? 'Professor'} size="sm" />
                <Button size="sm" variant="ghost" label="Sair" href="/logout" />
              </HStack>
            }
          />
        }
        sideNav={
          <SideNav
            collapsible={{ hasButton: true }}
            header={
              <SideNavHeading
                heading="Área do Professor"
                subheading={currentUser?.email ?? ''}
                headingHref="/professor"
              />
            }
            topContent={
              <Button
                variant="primary"
                width="100%"
                label="Criar Novo Curso"
                href="/professor/cursos/novo"
              />
            }
          >
            <SideNavSection title="Gestão de Ensino">
              <SideNavItem
                label="Dashboard"
                href="/professor"
                icon="info"
                isSelected={pathname === '/professor'}
              />
              <SideNavItem
                label="Meus Cursos"
                href="/professor/cursos"
                icon="viewColumns"
                isSelected={
                  pathname === '/professor/cursos' ||
                  (pathname.startsWith('/professor/cursos/') &&
                    pathname !== '/professor/cursos/novo')
                }
              />
              <SideNavItem
                label="Criar Curso"
                href="/professor/cursos/novo"
                icon="upload"
                isSelected={pathname === '/professor/cursos/novo'}
              />
            </SideNavSection>
            <SideNavSection title="Turmas & Resultados">
              <SideNavItem
                label="Alunos Matriculados"
                href="/professor/alunos"
                icon="check"
                isSelected={pathname === '/professor/alunos'}
              />
              <SideNavItem
                label="Indicadores"
                href="/professor/indicadores"
                icon="clock"
                isSelected={pathname === '/professor/indicadores'}
              />
            </SideNavSection>
          </SideNav>
        }
      >
        <Section variant="transparent" padding={0} maxWidth={1200}>
          <Outlet />
        </Section>
      </AppShell>
    </RoleGuard>
  );
}
