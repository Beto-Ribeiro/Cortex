import { Outlet } from 'react-router';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Center } from '@astryxdesign/core/Center';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { TopNav } from '@astryxdesign/core/TopNav';
import { CortexLogo } from '@/components/common/CortexLogo';
import { DemoEnvironmentBanner } from '@/components/common/DemoEnvironmentBanner';

export function AuthLayout() {
  return (
    <AppShell
      height="auto"
      variant="wash"
      banner={<DemoEnvironmentBanner />}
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
              <Button size="sm" variant="secondary" label="Perfis Demo" href="/demo" />
            </HStack>
          }
        />
      }
    >
      <Section variant="transparent" paddingBlock={6} paddingInline={4}>
        <Center>
          <Section variant="transparent" padding={0} maxWidth={680} width="100%">
            <Outlet />
          </Section>
        </Center>
      </Section>
    </AppShell>
  );
}
