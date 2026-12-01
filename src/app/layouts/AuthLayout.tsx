import { Outlet, useLocation } from 'react-router';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { TopNav } from '@astryxdesign/core/TopNav';
import { CortexLogo } from '@/components/common/CortexLogo';
import { PlatformMaintenanceBanner } from '@/components/common/PlatformMaintenanceBanner';
import { useAuth } from '@/features/auth/context/AuthContext';

export function AuthLayout() {
  const { pathname } = useLocation();
  const { platformSettings } = useAuth();
  const allowRegistration = platformSettings?.allowSelfRegistration ?? true;

  return (
    <AppShell
      height="auto"
      variant="wash"
      banner={<PlatformMaintenanceBanner />}
      topNav={
        <TopNav
          label="Navegação de autenticação"
          heading={
            <Link href="/" label="Cortex — Página inicial">
              <CortexLogo size="md" />
            </Link>
          }
          endContent={
            <HStack gap={2}>
              <Button size="sm" variant="ghost" label="Voltar ao Catálogo" href="/catalogo" />
              {pathname !== '/login' && (
                <Button size="sm" variant="secondary" label="Entrar" href="/login" />
              )}
              {pathname !== '/cadastro' && allowRegistration && (
                <Button size="sm" variant="primary" label="Criar Conta" href="/cadastro" />
              )}
            </HStack>
          }
        />
      }
    >
      <Section variant="transparent" paddingBlock={6} paddingInline={4}>
        <Center>
          <Section variant="transparent" padding={0} maxWidth={560} width="100%">
            <Outlet />
          </Section>
        </Center>
      </Section>
    </AppShell>
  );
}
