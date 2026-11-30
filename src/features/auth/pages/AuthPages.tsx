import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { useAuth } from '@/features/auth/context/AuthContext';
import { roleLabelMap } from '@/lib/formatters';
import { isValidEmail, validateMinLength, validateRequired } from '@/lib/validators';
import { services } from '@/services/service-registry';
import type { UserRole } from '@/types/domain.types';

const ROLE_DEFAULT_PATH: Record<UserRole, string> = {
  student: '/aluno',
  teacher: '/professor',
  admin: '/admin',
};

export function LoginPage() {
  const { currentUser, loginWithCredentials, loginAsRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showToast = useToast();
  const redirectParam = searchParams.get('redirect');

  const [email, setEmail] = useState('aluno@demo.local');
  const [password, setPassword] = useState('demo1234');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser && !redirectParam) {
      navigate(ROLE_DEFAULT_PATH[currentUser.role], { replace: true });
    }
  }, [currentUser, navigate, redirectParam]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    if (!isValidEmail(email)) nextErrors.email = 'Informe um e-mail válido.';
    const passErr = validateMinLength(password, 4, 'Senha de demonstração');
    if (passErr) nextErrors.password = passErr;

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const session = await loginWithCredentials(email, password);
      showToast({
        body: `Login simulado realizado (${roleLabelMap[session.role]}).`,
        type: 'info',
      });
      navigate(redirectParam || ROLE_DEFAULT_PATH[session.role], { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Falha no login simulado.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleQuickRole(role: UserRole) {
    setIsSubmitting(true);
    try {
      await loginAsRole(role);
      navigate(redirectParam || ROLE_DEFAULT_PATH[role], { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Entrar no Cortex</Heading>
          <Text color="secondary" size="sm">
            Autenticação exclusivamente visual para demonstração da Etapa 1.
          </Text>
        </VStack>

        <Banner
          status="info"
          title="Contas de Demonstração"
          description="Use aluno@demo.local, professor@demo.local ou admin@demo.local (qualquer senha com 4+ caracteres)."
        />

        {submitError && (
          <Banner status="error" title="Não foi possível entrar" description={submitError} />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <FormLayout>
            <TextInput
              label="E-mail"
              type="email"
              isRequired
              value={email}
              onChange={setEmail}
              placeholder="aluno@demo.local"
              status={errors.email ? { type: 'error', message: errors.email } : undefined}
            />
            <TextInput
              label="Senha (visual)"
              type="password"
              isRequired
              value={password}
              onChange={setPassword}
              placeholder="••••••"
              status={errors.password ? { type: 'error', message: errors.password } : undefined}
            />
            <HStack hAlign="end">
              <Link href="/recuperar-senha" size="sm">
                Esqueci minha senha
              </Link>
            </HStack>
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Entrar na Demonstração"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>

        <Divider />

        <VStack gap={2}>
          <Text size="sm" weight="medium">
            Acesso rápido por perfil (1 clique):
          </Text>
          <HStack gap={2} wrap="wrap">
            <Button
              size="sm"
              variant="secondary"
              label="Entrar como Aluno"
              onClick={() => void handleQuickRole('student')}
            />
            <Button
              size="sm"
              variant="secondary"
              label="Entrar como Professor"
              onClick={() => void handleQuickRole('teacher')}
            />
            <Button
              size="sm"
              variant="secondary"
              label="Entrar como Admin"
              onClick={() => void handleQuickRole('admin')}
            />
          </HStack>
        </VStack>

        <Text size="sm" color="secondary">
          Ainda não possui conta demo?{' '}
          <Link href="/cadastro" size="sm">
            Criar cadastro visual
          </Link>
        </Text>
      </VStack>
    </Card>
  );
}

export function RegisterPage() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    const nameErr = validateRequired(name, 'Nome completo');
    if (nameErr) nextErrors.name = nameErr;
    if (!isValidEmail(email)) nextErrors.email = 'Informe um e-mail válido.';
    const passErr = validateMinLength(password, 6, 'Senha');
    if (passErr) nextErrors.password = passErr;
    if (!acceptTerms) nextErrors.terms = 'É necessário aceitar os termos de demonstração.';

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const session = await registerUser({ name, email, role });
      showToast({
        body: 'Conta simulada criada e conectada localmente.',
        type: 'info',
      });
      navigate(ROLE_DEFAULT_PATH[session.role], { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro no cadastro simulado.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Criar Conta (Visual)</Heading>
          <Text size="sm" color="secondary">
            Os dados permanecem apenas nesta sessão de demonstração do navegador.
          </Text>
        </VStack>

        {submitError && (
          <Banner status="error" title="Erro ao cadastrar" description={submitError} />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <FormLayout>
            <TextInput
              label="Nome completo"
              isRequired
              value={name}
              onChange={setName}
              placeholder="Ex.: Ana Beatriz"
              status={errors.name ? { type: 'error', message: errors.name } : undefined}
            />
            <TextInput
              label="E-mail"
              type="email"
              isRequired
              value={email}
              onChange={setEmail}
              placeholder="ana@demo.local"
              status={errors.email ? { type: 'error', message: errors.email } : undefined}
            />
            <Selector
              label="Perfil desejado na demonstração"
              value={role}
              onChange={(val) => setRole((val as 'student' | 'teacher') ?? 'student')}
              options={[
                { value: 'student', label: 'Aluno (estudar cursos e ganhar badges)' },
                { value: 'teacher', label: 'Professor (criar e publicar cursos)' },
              ]}
            />
            <TextInput
              label="Senha (visual)"
              type="password"
              isRequired
              value={password}
              onChange={setPassword}
              placeholder="Mínimo 6 caracteres"
              status={errors.password ? { type: 'error', message: errors.password } : undefined}
            />
            <CheckboxInput
              label="Concordo com os termos do modo de demonstração (sem persistência em backend)"
              value={acceptTerms}
              onChange={setAcceptTerms}
              status={errors.terms ? { type: 'error', message: errors.terms } : undefined}
            />
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Criar Conta Simulada"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>

        <Text size="sm" color="secondary">
          Já possui conta simulada?{' '}
          <Link href="/login" size="sm">
            Fazer login
          </Link>
        </Text>
      </VStack>
    </Card>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isValidEmail(email)) {
      setError('Informe um e-mail válido.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await services.auth.requestPasswordRecovery(email);
      setSuccessMessage(res.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Recuperar Senha (Visual)</Heading>
          <Text size="sm" color="secondary">
            Simulação visual do fluxo de recuperação. Nenhum e-mail real é enviado na Etapa 1.
          </Text>
        </VStack>

        {successMessage && (
          <Banner
            status="success"
            title="Instruções simuladas"
            description={successMessage}
            endContent={
              <Button size="sm" variant="secondary" label="Ir para Redefinição" href="/redefinir-senha" />
            }
          />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <FormLayout>
            <TextInput
              label="E-mail da conta"
              type="email"
              isRequired
              value={email}
              onChange={setEmail}
              placeholder="aluno@demo.local"
              status={error ? { type: 'error', message: error } : undefined}
            />
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Simular Envio de Link"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>

        <Link href="/login" size="sm">
          Voltar ao login
        </Link>
      </VStack>
    </Card>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    const passErr = validateMinLength(password, 6, 'Nova senha');
    if (passErr) nextErrors.password = passErr;
    if (password !== confirmPassword) {
      nextErrors.confirm = 'As senhas não conferem.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await services.auth.resetPasswordSimulated('demo-token', password);
      setDoneMessage(res.message);
      setPassword('');
      setConfirmPassword('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <Heading level={1}>Redefinir Senha (Visual)</Heading>

        {doneMessage && (
          <Banner
            status="success"
            title="Concluído"
            description={doneMessage}
            endContent={<Button size="sm" variant="primary" label="Ir para Login" href="/login" />}
          />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <FormLayout>
            <TextInput
              label="Nova senha"
              type="password"
              isRequired
              value={password}
              onChange={setPassword}
              status={errors.password ? { type: 'error', message: errors.password } : undefined}
            />
            <TextInput
              label="Confirmar nova senha"
              type="password"
              isRequired
              value={confirmPassword}
              onChange={setConfirmPassword}
              status={errors.confirm ? { type: 'error', message: errors.confirm } : undefined}
            />
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Confirmar Nova Senha"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>
      </VStack>
    </Card>
  );
}

export function LogoutPage() {
  const { logout } = useAuth();
  const [done, setDone] = useState(false);

  useEffect(() => {
    void logout().then(() => setDone(true));
  }, [logout]);

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="check" size="lg" color="success" />}
        title={done ? 'Sessão simulada encerrada' : 'Encerrando sessão simulada...'}
        description="Você saiu do perfil de demonstração com segurança. Os dados locais da demonstração permanecem preservados até que você clique em Restaurar Seed."
        actions={
          <HStack gap={2}>
            <Button variant="primary" label="Entrar Novamente" href="/login" />
            <Button variant="secondary" label="Central Demo" href="/demo" />
            <Button variant="ghost" label="Ir para Início" href="/" />
          </HStack>
        }
      />
    </Card>
  );
}

export function AccessDeniedPage() {
  const { currentUser, loginAsRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as {
    requiredRoles?: UserRole[];
    attemptedPath?: string;
  };
  const requiredRole = state.requiredRoles?.[0];

  async function handleSwitchRequired() {
    if (!requiredRole) return;
    await loginAsRole(requiredRole);
    navigate(state.attemptedPath || ROLE_DEFAULT_PATH[requiredRole], { replace: true });
  }

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="warning" size="lg" color="error" />}
        title="Acesso Negado (Demonstração de UX)"
        description={
          currentUser
            ? `Seu perfil atual (${roleLabelMap[currentUser.role]}) não tem permissão visual para acessar ${
                state.attemptedPath ?? 'esta área'
              }.`
            : 'Você precisa entrar com um perfil autorizado para visualizar esta rota.'
        }
        actions={
          <HStack gap={2} wrap="wrap">
            {requiredRole && (
              <Button
                variant="primary"
                label={`Trocar para ${roleLabelMap[requiredRole]} (Demo)`}
                onClick={() => void handleSwitchRequired()}
              />
            )}
            {currentUser ? (
              <Button
                variant="secondary"
                label="Voltar ao Meu Painel"
                href={ROLE_DEFAULT_PATH[currentUser.role]}
              />
            ) : (
              <Button variant="primary" label="Fazer Login" href="/login" />
            )}
            <Button variant="ghost" label="Central Demo" href="/demo" />
          </HStack>
        }
      />
    </Card>
  );
}

export function SessionExpiredPage() {
  const { clearSessionExpiry, currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');

  async function handleRenew() {
    await clearSessionExpiry();
    navigate(
      redirect || (currentUser ? ROLE_DEFAULT_PATH[currentUser.role] : '/demo'),
      { replace: true },
    );
  }

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="clock" size="lg" color="warning" />}
        title="Sessão Simulada Expirada"
        description="Este estado demonstra como o aplicativo reage quando o tempo da sessão expira. Na Etapa 2 será integrado ao refresh token do Supabase Auth."
        actions={
          <HStack gap={2} wrap="wrap">
            <Button
              variant="primary"
              label="Renovar Sessão (Demo)"
              onClick={() => void handleRenew()}
            />
            <Button variant="secondary" label="Ir para Login" href="/login" />
          </HStack>
        }
      />
    </Card>
  );
}
