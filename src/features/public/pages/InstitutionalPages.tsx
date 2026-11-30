import { useState, type FormEvent } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { CortexLogo } from '@/components/common/CortexLogo';
import { PageHeader } from '@/components/common/PageHeader';
import { isValidEmail, validateMinLength, validateRequired } from '@/lib/validators';

export function AboutPage() {
  return (
    <VStack gap={5}>
      <PageHeader
        title="Sobre o Cortex"
        subtitle="Arquitetura educacional centrada na sabedoria estruturada e em experiência frontend validada antes do backend."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Sobre' }]}
      />

      <Card padding={5}>
        <VStack gap={4}>
          <CortexLogo size="lg" />
          <Heading level={2}>Desenvolvimento em Duas Etapas</Heading>
          <Text>
            O Cortex foi projetado para validar rigorosamente a jornada de visitantes, alunos,
            professores e administradores durante a Etapa 1 (Frontend) utilizando React 19,
            TypeScript, Astryx Design System (tema Gothic) e contratos de serviço desacoplados.
          </Text>
          <Text color="secondary">
            Todos os dados exibidos nesta fase são simulados localmente para demonstração de fluxo.
            Na Etapa 2 (planejada e documentada), os contratos serão conectados ao Supabase Auth,
            PostgreSQL com políticas RLS e Supabase Storage sem necessidade de reescrever telas.
          </Text>
        </VStack>
      </Card>

      <Grid columns={{ minWidth: 250 }} gap={4}>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Alunos</Heading>
            <Text size="sm" color="secondary">
              Player unificado para vídeo, texto, arquivos e conteúdo misto, com progresso em tempo
              real e badges de conquista.
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Professores</Heading>
            <Text size="sm" color="secondary">
              Estúdio completo para estruturar módulos, reordenar aulas, simular anexos de materiais e
              pré-visualizar o curso antes de publicar.
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Administradores</Heading>
            <Text size="sm" color="secondary">
              Governança de usuários, fila de moderação, gestão de categorias, badges, matrículas e
              trilha de auditoria simulada.
            </Text>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}

export function ContactPage() {
  const showToast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('duvida');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    const nameErr = validateRequired(name, 'Nome');
    if (nameErr) nextErrors.name = nameErr;
    if (!isValidEmail(email)) nextErrors.email = 'Informe um e-mail válido.';
    const msgErr = validateMinLength(message, 15, 'Mensagem');
    if (msgErr) nextErrors.message = msgErr;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    setIsSubmitting(false);
    setSentSuccess(true);
    setName('');
    setEmail('');
    setMessage('');
    showToast({
      body: 'Solicitação de suporte simulada registrada com sucesso.',
      type: 'info',
    });
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Contato e Suporte"
        subtitle="Tire dúvidas sobre a demonstração do Cortex ou envie uma mensagem simulada."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Contato' }]}
      />

      <Grid columns={{ minWidth: 280 }} gap={5}>
        <Card padding={5}>
          <VStack gap={4}>
            <Heading level={2}>Enviar Mensagem (Simulado)</Heading>

            {sentSuccess && (
              <Banner
                status="success"
                title="Mensagem recebida na demonstração"
                description="Este envio valida o formulário localmente sem acionar backend real."
              />
            )}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate>
              <FormLayout>
                <TextInput
                  label="Seu nome"
                  isRequired
                  value={name}
                  onChange={setName}
                  placeholder="Ex.: Maria Clara"
                  status={errors.name ? { type: 'error', message: errors.name } : undefined}
                />
                <TextInput
                  label="E-mail de contato"
                  type="email"
                  isRequired
                  value={email}
                  onChange={setEmail}
                  placeholder="voce@exemplo.com"
                  status={errors.email ? { type: 'error', message: errors.email } : undefined}
                />
                <Selector
                  label="Assunto"
                  value={topic}
                  onChange={(val) => setTopic(val ?? 'duvida')}
                  options={[
                    { value: 'duvida', label: 'Dúvida sobre cursos' },
                    { value: 'suporte', label: 'Suporte técnico na demonstração' },
                    { value: 'docente', label: 'Quero atuar como professor' },
                  ]}
                />
                <TextArea
                  label="Mensagem"
                  isRequired
                  rows={4}
                  value={message}
                  onChange={setMessage}
                  placeholder="Descreva sua dúvida com pelo menos 15 caracteres..."
                  status={errors.message ? { type: 'error', message: errors.message } : undefined}
                />
                <Button
                  type="submit"
                  variant="primary"
                  label="Enviar Mensagem"
                  isLoading={isSubmitting}
                  isDisabled={isSubmitting}
                />
              </FormLayout>
            </form>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={2}>Perguntas Frequentes</Heading>
            <CollapsibleGroup defaultValue="faq-1">
              <Collapsible
                value="faq-1"
                trigger={<Text weight="semibold">Os dados salvos vão para algum banco de dados?</Text>}
              >
                <Text size="sm" color="secondary">
                  Não. Durante a Etapa 1 todas as operações usam serviços Mock e estado temporário no
                  navegador. A persistência real no Supabase será feita somente na Etapa 2.
                </Text>
              </Collapsible>
              <Collapsible
                value="faq-2"
                trigger={<Text weight="semibold">Como testo os perfis de Aluno, Professor e Admin?</Text>}
              >
                <Text size="sm" color="secondary">
                  Use os botões rápidos na barra superior de demonstração ou acesse a página Central
                  Demo (/demo) para entrar com 1 clique.
                </Text>
              </Collapsible>
              <Collapsible
                value="faq-3"
                trigger={<Text weight="semibold">Como conquisto um Badge na demonstração?</Text>}
              >
                <Text size="sm" color="secondary">
                  Entre como Aluno (aluno@demo.local), abra o curso "Arquitetura Frontend Escalável"
                  (que já está em 75%) e conclua a última aula para liberar o badge "Arquiteto do
                  Córtex".
                </Text>
              </Collapsible>
            </CollapsibleGroup>
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}

export function TermsPage() {
  return (
    <VStack gap={4}>
      <PageHeader
        title="Termos de Uso (Demonstração)"
        subtitle="Documento institucional referente à versão de demonstração frontend do Cortex."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Termos de Uso' }]}
      />
      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={2}>1. Natureza da Etapa 1</Heading>
          <Text>
            Esta aplicação encontra-se em Modo de Demonstração (Etapa 1 - Frontend). Nenhuma conta,
            matrícula, certificado ou arquivo anexado possui validade jurídica ou persistência em
            servidor nesta fase.
          </Text>
          <Heading level={2}>2. Dados Fictícios</Heading>
          <Text color="secondary">
            Todas as contas (@demo.local), cursos, indicadores e registros de log apresentados são
            exclusivamente fictícios para validação de experiência de usuário.
          </Text>
          <Heading level={2}>3. Evolução para Produção (Etapa 2)</Heading>
          <Text color="secondary">
            Termos definitivos de uso e contratos de serviço serão publicados após a integração com
            infraestrutura de backend autorizada.
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}

export function PrivacyPage() {
  return (
    <VStack gap={4}>
      <PageHeader
        title="Política de Privacidade (Demonstração)"
        subtitle="Transparência sobre dados locais durante a Etapa 1."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Privacidade' }]}
      />
      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={2}>1. Ausência de Coleta em Backend</Heading>
          <Text>
            Na Etapa 1, o Cortex não transmite dados pessoais, senhas ou arquivos para servidores
            externos nem utiliza banco de dados remoto.
          </Text>
          <Heading level={2}>2. Uso Temporário de Armazenamento Local</Heading>
          <Text color="secondary">
            O navegador armazena apenas o estado simulado da demonstração na chave isolada
            cortex_demo_state_v1 para permitir testar fluxos entre telas. Você pode apagar esse
            estado a qualquer momento clicando em "Restaurar Seed".
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Icon icon="error" size="lg" color="warning" />}
      title="404 — Página não encontrada"
      description="O endereço acessado não existe ou foi movido nesta demonstração."
      actions={
        <HStack gap={2}>
          <Button variant="primary" label="Ir para o Início" href="/" />
          <Button variant="secondary" label="Explorar Catálogo" href="/catalogo" />
        </HStack>
      }
    />
  );
}
