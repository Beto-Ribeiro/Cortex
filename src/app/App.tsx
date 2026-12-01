import { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { LinkProvider } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { Theme } from '@astryxdesign/core/theme';
import { VStack } from '@astryxdesign/core/VStack';
import { defaultThemeSlug, themeModes, themes } from '../astryx-themes';
import { CortexLogo } from '@/components/common/CortexLogo';
import { RouterLink } from '@/components/common/RouterLink';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AppRoutes } from './router';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function MissingBackendConfigScreen() {
  return (
    <Section variant="muted" minHeight="100dvh" padding={6}>
      <Center minHeight="85dvh">
        <Card padding={6} maxWidth={640} width="100%">
          <VStack gap={4}>
            <CortexLogo size="lg" />
            <Heading level={1}>Configuração do Supabase Necessária</Heading>
            <Text color="secondary">
              O Cortex está em modo de produção definitivo e requer as variáveis de ambiente do
              Supabase configuradas na Vercel (ou no arquivo .env local) antes do build.
            </Text>
            <Banner
              status="warning"
              title="Variáveis de Ambiente Obrigatórias"
              description="Adicione as chaves abaixo em Settings -> Environment Variables no painel da Vercel e execute um novo Redeploy."
            />
            <List hasDividers>
              <ListItem
                label="VITE_SUPABASE_URL"
                description="URL do seu projeto Supabase (ex.: https://seu-projeto.supabase.co)"
              />
              <ListItem
                label="VITE_SUPABASE_ANON_KEY (ou VITE_SUPABASE_PUBLISHABLE_KEY)"
                description="Chave pública anon ou publishable do projeto Supabase"
              />
              <ListItem
                label="SUPABASE_SERVICE_ROLE_KEY (opcional — servidor Vercel)"
                description="Chave secreta exclusiva para criação direta de usuários pelo painel Admin (/api/admin/users)"
              />
            </List>
          </VStack>
        </Card>
      </Center>
    </Section>
  );
}

export function App() {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={themeModes[defaultThemeSlug] ?? 'dark'}>
      <LinkProvider component={RouterLink}>
        {isSupabaseConfigured ? (
          <AuthProvider>
            <BrowserRouter>
              <ScrollToTop />
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        ) : (
          <MissingBackendConfigScreen />
        )}
      </LinkProvider>
    </Theme>
  );
}
