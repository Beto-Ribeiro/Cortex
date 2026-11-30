import { useNavigate } from 'react-router';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { roleLabelMap } from '@/lib/formatters';
import type { UserRole } from '@/types/domain.types';

const DEMO_CARDS: Array<{
  title: string;
  email: string;
  role: UserRole;
  userId?: string;
  targetPath: string;
  badgeVariant: 'info' | 'purple' | 'warning' | 'neutral';
  highlights: string;
}> = [
  {
    title: 'Lucas Ferreira — Aluno Principal',
    email: 'aluno@demo.local',
    role: 'student',
    userId: 'user-student-1',
    targetPath: '/aluno',
    badgeVariant: 'info',
    highlights:
      'Possui cursos com 100%, 75% (a 1 aula de desbloquear badge!), 25% e 0% de progresso.',
  },
  {
    title: 'Camila Souza — Aluna Sem Matrículas',
    email: 'camila.aluna@demo.local',
    role: 'student',
    userId: 'user-student-4',
    targetPath: '/aluno/cursos',
    badgeVariant: 'neutral',
    highlights:
      'Ideal para validar Empty States (nenhum curso matriculado, nenhum badge conquistado ainda).',
  },
  {
    title: 'Prof. Rafael Mendes — Professor',
    email: 'professor@demo.local',
    role: 'teacher',
    userId: 'user-teacher-1',
    targetPath: '/professor',
    badgeVariant: 'purple',
    highlights:
      'Crie cursos, organize módulos e aulas, simule upload de materiais, visualize preview e publique no catálogo.',
  },
  {
    title: 'Helena Costa — Administradora',
    email: 'admin@demo.local',
    role: 'admin',
    userId: 'user-admin-1',
    targetPath: '/admin',
    badgeVariant: 'warning',
    highlights:
      'Gerencie usuários, professores, alunos, categorias, badges, fila de moderação, matrículas e logs simulados.',
  },
];

export function DemoHubPage() {
  const {
    currentUser,
    isForceError,
    setForceError,
    loginAsRole,
    logout,
    simulateSessionExpiry,
    resetDemoData,
  } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  async function handleEnterAs(role: UserRole, targetPath: string, userId?: string) {
    await loginAsRole(role, userId);
    showToast({
      body: `Conectado em modo demonstração como ${roleLabelMap[role]}.`,
      type: 'info',
    });
    navigate(targetPath);
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Central de Demonstração (Etapa 1)"
        subtitle="Alterne entre perfis fictícios, simule erros ou expiração de sessão e valide toda a experiência frontend."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Central Demo' }]}
      />

      <Banner
        status="warning"
        title="MODO DE DEMONSTRAÇÃO - DADOS NÃO PERSISTIDOS NO BACKEND"
        description="Autenticação simulada apenas para validação de UX. Segurança real será implementada na Etapa 2 com Supabase Auth e PostgreSQL RLS."
      />

      {currentUser && (
        <Card padding={4}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Text weight="semibold">Sessão Simulada Ativa</Text>
              <Text size="sm" color="secondary">
                {currentUser.name} ({currentUser.email}) • Perfil: {roleLabelMap[currentUser.role]}
              </Text>
            </VStack>
            <HStack gap={2} wrap="wrap">
              <Button
                size="sm"
                variant="secondary"
                label="Simular Sessão Expirada"
                onClick={() => {
                  void simulateSessionExpiry().then(() => navigate('/sessao-expirada'));
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                label="Encerrar Sessão"
                onClick={() => {
                  void logout().then(() => showToast({ body: 'Sessão encerrada.', type: 'info' }));
                }}
              />
            </HStack>
          </HStack>
        </Card>
      )}

      <Grid columns={{ minWidth: 260 }} gap={4}>
        {DEMO_CARDS.map((card) => (
          <Card key={card.email} padding={4}>
            <VStack gap={3} height="100%" vAlign="between">
              <VStack gap={2}>
                <Badge label={roleLabelMap[card.role]} variant={card.badgeVariant} />
                <Heading level={3}>{card.title}</Heading>
                <Text size="sm" type="code" color="accent">
                  {card.email}
                </Text>
                <Text size="sm" color="secondary">
                  {card.highlights}
                </Text>
              </VStack>
              <Button
                variant="primary"
                width="100%"
                label={`Entrar como ${roleLabelMap[card.role]}`}
                onClick={() => void handleEnterAs(card.role, card.targetPath, card.userId)}
              />
            </VStack>
          </Card>
        ))}
      </Grid>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Controles de Simulação de Interface</Heading>
          <Switch
            label="Simular erro de serviço nas próximas consultas"
            description="Ativa falhas controladas nos serviços Mock para validar Banners de erro e botões de nova tentativa."
            value={isForceError}
            onChange={setForceError}
          />
          <HStack gap={2} wrap="wrap">
            <Button
              variant="secondary"
              label="Testar Tela de Acesso Negado"
              href="/acesso-negado"
            />
            <Button
              variant="destructive"
              label="Restaurar Dados de Demonstração (Seed)"
              onClick={() => {
                resetDemoData();
                showToast({
                  body: 'Estado simulado restaurado aos dados originais.',
                  type: 'info',
                });
              }}
            />
          </HStack>
        </VStack>
      </Card>
    </VStack>
  );
}
