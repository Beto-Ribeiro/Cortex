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

export function AdminLayout() {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowedRoles={['admin']}>
      <AppShell
        height="fill"
        variant="elevated"
        contentPadding={4}
        banner={<PlatformMaintenanceBanner />}
        topNav={
          <TopNav
            label="Navegação administrativa"
            heading={
              <Link href="/" label="Cortex — Início">
                <CortexLogo size="md" />
              </Link>
            }
            startContent={
              <>
                <TopNavItem label="Catálogo Público" href="/catalogo" />
                <TopNavItem
                  label="Console Admin"
                  href="/admin"
                  isSelected={pathname.startsWith('/admin')}
                />
              </>
            }
            endContent={
              <HStack gap={2} vAlign="center">
                <Avatar name={currentUser?.name ?? 'Admin'} size="sm" />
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
                heading="Administração"
                subheading={currentUser?.email ?? ''}
                headingHref="/admin"
              />
            }
          >
            <SideNavSection title="Visão Geral">
              <SideNavItem
                label="Dashboard"
                href="/admin"
                icon="info"
                isSelected={pathname === '/admin'}
              />
              <SideNavItem
                label="Moderação"
                href="/admin/moderacao"
                icon="warning"
                isSelected={pathname === '/admin/moderacao'}
              />
            </SideNavSection>
            <SideNavSection title="Pessoas">
              <SideNavItem
                label="Usuários"
                href="/admin/usuarios"
                icon="search"
                isSelected={pathname === '/admin/usuarios'}
              />
              <SideNavItem
                label="Professores"
                href="/admin/professores"
                icon="wrench"
                isSelected={pathname === '/admin/professores'}
              />
              <SideNavItem
                label="Alunos"
                href="/admin/alunos"
                icon="check"
                isSelected={pathname === '/admin/alunos'}
              />
            </SideNavSection>
            <SideNavSection title="Catálogo & Gamificação">
              <SideNavItem
                label="Cursos"
                href="/admin/cursos"
                icon="viewColumns"
                isSelected={pathname === '/admin/cursos'}
              />
              <SideNavItem
                label="Categorias"
                href="/admin/categorias"
                icon="funnel"
                isSelected={pathname === '/admin/categorias'}
              />
              <SideNavItem
                label="Badges"
                href="/admin/badges"
                icon="success"
                isSelected={pathname === '/admin/badges'}
              />
              <SideNavItem
                label="Matrículas"
                href="/admin/matriculas"
                icon="checkDouble"
                isSelected={pathname === '/admin/matriculas'}
              />
            </SideNavSection>
            <SideNavSection title="Sistema">
              <SideNavItem
                label="Logs de Auditoria"
                href="/admin/logs"
                icon="clock"
                isSelected={pathname === '/admin/logs'}
              />
              <SideNavItem
                label="Configurações"
                href="/admin/configuracoes"
                icon="wrench"
                isSelected={pathname === '/admin/configuracoes'}
              />
            </SideNavSection>
          </SideNav>
        }
      >
        <Section variant="transparent" padding={0} maxWidth={1240}>
          <Outlet />
        </Section>
      </AppShell>
    </RoleGuard>
  );
}
