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

export function StudentLayout() {
  const { pathname } = useLocation();
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowedRoles={['student']}>
      <AppShell
        height="fill"
        variant="elevated"
        contentPadding={4}
        banner={<PlatformMaintenanceBanner />}
        topNav={
          <TopNav
            label="Navegação do aluno"
            heading={
              <Link href="/" label="Cortex — Início">
                <CortexLogo size="md" />
              </Link>
            }
            startContent={
              <>
                <TopNavItem label="Catálogo Público" href="/catalogo" />
                <TopNavItem label="Meu Painel" href="/aluno" isSelected={pathname === '/aluno'} />
              </>
            }
            endContent={
              <HStack gap={2} vAlign="center">
                <Avatar name={currentUser?.name ?? 'Aluno'} size="sm" />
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
                heading="Área do Aluno"
                subheading={currentUser?.email ?? ''}
                headingHref="/aluno"
              />
            }
          >
            <SideNavSection title="Aprendizagem">
              <SideNavItem
                label="Dashboard"
                href="/aluno"
                icon="info"
                isSelected={pathname === '/aluno'}
              />
              <SideNavItem
                label="Meus Cursos"
                href="/aluno/cursos"
                icon="viewColumns"
                isSelected={pathname === '/aluno/cursos' || pathname.startsWith('/aluno/cursos/')}
              />
              <SideNavItem
                label="Continuar Assistindo"
                href="/aluno/continuar"
                icon="chevronRight"
                isSelected={pathname === '/aluno/continuar'}
              />
              <SideNavItem
                label="Materiais"
                href="/aluno/materiais"
                icon="upload"
                isSelected={pathname === '/aluno/materiais'}
              />
            </SideNavSection>
            <SideNavSection title="Evolução & Conquistas">
              <SideNavItem
                label="Meu Progresso"
                href="/aluno/progresso"
                icon="clock"
                isSelected={pathname === '/aluno/progresso'}
              />
              <SideNavItem
                label="Cursos Concluídos"
                href="/aluno/concluidos"
                icon="checkDouble"
                isSelected={pathname === '/aluno/concluidos'}
              />
              <SideNavItem
                label="Badges"
                href="/aluno/badges"
                icon="success"
                isSelected={pathname === '/aluno/badges'}
              />
            </SideNavSection>
            <SideNavSection title="Minha Conta">
              <SideNavItem
                label="Meu Perfil"
                href="/aluno/perfil"
                icon="info"
                isSelected={pathname === '/aluno/perfil'}
              />
              <SideNavItem
                label="Configurações"
                href="/aluno/configuracoes"
                icon="wrench"
                isSelected={pathname === '/aluno/configuracoes'}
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
