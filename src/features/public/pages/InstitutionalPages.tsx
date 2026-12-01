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
import { recordAuditLog } from '@/services/supabase/audit-logger';

export function AboutPage() {
  return (
    <VStack gap={5}>
      <PageHeader
        title="Sobre o Cortex"
        subtitle="Plataforma educacional focada em ensino estruturado, trilhas modulares e acompanhamento de evolução real."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Sobre' }]}
      />

      <Card padding={5}>
        <VStack gap={4}>
          <CortexLogo size="lg" />
          <Heading level={2}>Nossa Proposta Educacional</Heading>
          <Text>
            O Cortex reúne estudantes, professores especialistas e gestores acadêmicos em um
            ambiente moderno de ensino contínuo. Cada curso é organizado em módulos progressivos
            com suporte a aulas em vídeo, conteúdo textual em Markdown e arquivos complementares.
          </Text>
          <Text color="secondary">
            Toda a plataforma opera com autenticação segura, controle de acesso baseado em perfis
            (Aluno, Professor e Administrador), armazenamento em nuvem de materiais didáticos e
            registro persistente de progresso e conquistas.
          </Text>
        </VStack>
      </Card>

      <Grid columns={{ minWidth: 250 }} gap={4}>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Alunos</Heading>
            <Text size="sm" color="secondary">
              Ambiente de estudo dedicado para vídeo, leitura técnica e materiais para download, com
              sincronização automática de progresso e medalhas de conquista.
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Professores</Heading>
            <Text size="sm" color="secondary">
              Estúdio docente para criar cursos, ordenar módulos e aulas, anexar arquivos de apoio e
              acompanhar métricas reais de conclusão das turmas.
            </Text>
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={3}>Para Administradores</Heading>
            <Text size="sm" color="secondary">
              Governança completa de usuários, fila de moderação editorial, catálogo de categorias,
              regras de gamificação, matrículas e auditoria.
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
    try {
      await recordAuditLog({
        action: 'SUPPORT_CONTACT_SENT',
        targetType: 'settings',
        details: `Contato enviado por ${name.trim()} (${email.trim()}) — Assunto: ${topic}.`,
      });
      setSentSuccess(true);
      setName('');
      setEmail('');
      setMessage('');
      showToast({
        body: 'Sua mensagem foi registrada com sucesso. Nossa equipe responderá por e-mail.',
        type: 'info',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Contato e Suporte"
        subtitle="Fale com nossa equipe acadêmica ou tire dúvidas sobre cursos e acesso."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Contato' }]}
      />

      <Grid columns={{ minWidth: 280 }} gap={5}>
        <Card padding={5}>
          <VStack gap={4}>
            <Heading level={2}>Enviar Mensagem</Heading>

            {sentSuccess && (
              <Banner
                status="success"
                title="Mensagem enviada com sucesso"
                description="Recebemos sua solicitação e entraremos em contato pelo e-mail informado."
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
                    { value: 'duvida', label: 'Dúvida sobre cursos e matrículas' },
                    { value: 'suporte', label: 'Suporte técnico na plataforma' },
                    { value: 'docente', label: 'Quero lecionar como professor' },
                  ]}
                />
                <TextArea
                  label="Mensagem"
                  isRequired
                  rows={4}
                  value={message}
                  onChange={setMessage}
                  placeholder="Descreva sua solicitação com pelo menos 15 caracteres..."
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
                trigger={<Text weight="semibold">Como funcionam as matrículas nos cursos?</Text>}
              >
                <Text size="sm" color="secondary">
                  Basta criar uma conta com perfil de Aluno, acessar qualquer curso publicado no
                  catálogo e clicar em Matricular-se Gratuitamente para iniciar imediatamente.
                </Text>
              </Collapsible>
              <Collapsible
                value="faq-2"
                trigger={<Text weight="semibold">Como posso publicar cursos como Professor?</Text>}
              >
                <Text size="sm" color="secondary">
                  Crie sua conta selecionando o perfil Professor (ou solicite habilitação à
                  administração). No Estúdio Docente você pode criar cursos, adicionar módulos,
                  aulas, materiais complementares e publicar no catálogo.
                </Text>
              </Collapsible>
              <Collapsible
                value="faq-3"
                trigger={<Text weight="semibold">Como funcionam os Badges de conquista?</Text>}
              >
                <Text size="sm" color="secondary">
                  Ao concluir sua primeira aula ou finalizar 100% das aulas de um curso, o Cortex
                  avalia automaticamente os critérios de conquistas e registra os badges na sua
                  conta.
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
        title="Termos de Uso"
        subtitle="Condições gerais de utilização da plataforma educacional Cortex LMS."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Termos de Uso' }]}
      />
      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={2}>1. Uso da Plataforma</Heading>
          <Text>
            Ao criar uma conta no Cortex LMS, o usuário compromete-se a fornecer informações
            verídicas, manter a confidencialidade de suas credenciais e utilizar os recursos
            educacionais de acordo com a legislação aplicável.
          </Text>
          <Heading level={2}>2. Propriedade Intelectual e Conteúdo Docente</Heading>
          <Text color="secondary">
            Os cursos, aulas, vídeos, textos e materiais complementares disponibilizados pertencem
            aos respectivos professores autores e à plataforma, sendo vedada a redistribuição não
            autorizada.
          </Text>
          <Heading level={2}>3. Governança e Moderação</Heading>
          <Text color="secondary">
            A administração reserva-se o direito de moderar conteúdos publicados e suspender contas
            que violem estas diretrizes de convivência e integridade acadêmica.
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
        title="Política de Privacidade"
        subtitle="Transparência sobre coleta, segurança e tratamento dos seus dados pessoais."
        breadcrumbs={[{ label: 'Início', href: '/' }, { label: 'Privacidade' }]}
      />
      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={2}>1. Dados Coletados</Heading>
          <Text>
            Coletamos apenas as informações essenciais para funcionamento acadêmico: nome, endereço
            de e-mail, perfil de acesso, matrículas realizadas, progresso em aulas e conquistas
            desbloqueadas.
          </Text>
          <Heading level={2}>2. Segurança e Controle de Acesso</Heading>
          <Text color="secondary">
            As senhas são armazenadas de forma criptografada pelo serviço de autenticação Supabase
            Auth e os dados acadêmicos são isolados por políticas de segurança em nível de linha
            (Row Level Security) no banco PostgreSQL.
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
      description="O endereço acessado não existe ou foi movido."
      actions={
        <HStack gap={2}>
          <Button variant="primary" label="Ir para o Início" href="/" />
          <Button variant="secondary" label="Explorar Catálogo" href="/catalogo" />
        </HStack>
      }
    />
  );
}
