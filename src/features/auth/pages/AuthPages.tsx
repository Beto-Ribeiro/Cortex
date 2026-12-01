import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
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
  const { currentUser, platformSettings, loginWithCredentials } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showToast = useToast();
  const redirectParam = searchParams.get('redirect');
  const allowRegistration = platformSettings?.allowSelfRegistration ?? true;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    if (!isValidEmail(email)) nextErrors.email = 'Informe um endereço de e-mail válido.';
    const passErr = validateMinLength(password, 6, 'Senha');
    if (passErr) nextErrors.password = passErr;

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const session = await loginWithCredentials(email, password);
      showToast({
        body: `Bem-vindo de volta (${roleLabelMap[session.role]}).`,
        type: 'info',
      });
      navigate(redirectParam || ROLE_DEFAULT_PATH[session.role], { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Não foi possível autenticar sua conta.');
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
            Acesse sua conta para continuar seus estudos ou gerenciar cursos.
          </Text>
        </VStack>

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
              placeholder="voce@exemplo.com"
              status={errors.email ? { type: 'error', message: errors.email } : undefined}
            />
            <TextInput
              label="Senha"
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
              label="Entrar"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>

        {allowRegistration && (
          <Text size="sm" color="secondary">
            Ainda não possui uma conta?{' '}
            <Link href="/cadastro" size="sm">
              Criar conta gratuitamente
            </Link>
          </Text>
        )}
      </VStack>
    </Card>
  );
}

export function RegisterPage() {
  const { registerUser, platformSettings } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const allowRegistration = platformSettings?.allowSelfRegistration ?? true;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmationEmailSent, setConfirmationEmailSent] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!allowRegistration) {
    return (
      <Card padding={5}>
        <EmptyState
          icon={<Icon icon="info" size="lg" color="warning" />}
          title="Cadastro temporariamente fechado"
          description="A criação autônoma de novas contas foi desativada pela administração da plataforma."
          actions={
            <HStack gap={2}>
              <Button variant="primary" label="Ir para Login" href="/login" />
              <Button variant="secondary" label="Falar com Suporte" href="/contato" />
            </HStack>
          }
        />
      </Card>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    const nameErr = validateRequired(name, 'Nome completo');
    if (nameErr) nextErrors.name = nameErr;
    if (!isValidEmail(email)) nextErrors.email = 'Informe um endereço de e-mail válido.';
    const passErr = validateMinLength(password, 6, 'Senha');
    if (passErr) nextErrors.password = passErr;
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'A confirmação de senha não confere.';
    }
    if (!acceptTerms) nextErrors.terms = 'É necessário aceitar os Termos de Uso e Privacidade.';

    setErrors(nextErrors);
    setSubmitError(null);
    setConfirmationEmailSent(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await registerUser({ name, email, password, role });
      if (result.requiresEmailConfirmation || !result.session) {
        setConfirmationEmailSent(email.trim().toLowerCase());
        setPassword('');
        setConfirmPassword('');
        return;
      }

      showToast({
        body: 'Conta criada com sucesso!',
        type: 'info',
      });
      navigate(ROLE_DEFAULT_PATH[result.session.role], { replace: true });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Erro ao criar sua conta.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Criar Conta</Heading>
          <Text size="sm" color="secondary">
            Cadastre-se no Cortex para estudar trilhas completas ou atuar como professor.
          </Text>
        </VStack>

        {confirmationEmailSent && (
          <Banner
            status="success"
            title="Confirme seu e-mail"
            description={`Enviamos um link de confirmação para ${confirmationEmailSent}. Após confirmar na sua caixa de entrada, faça login normalmente.`}
            endContent={<Button size="sm" variant="primary" label="Ir para Login" href="/login" />}
          />
        )}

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
              placeholder="voce@exemplo.com"
              status={errors.email ? { type: 'error', message: errors.email } : undefined}
            />
            <Selector
              label="Perfil de acesso"
              value={role}
              onChange={(val) => setRole((val as 'student' | 'teacher') ?? 'student')}
              options={[
                { value: 'student', label: 'Aluno (matricular-se em cursos e conquistar badges)' },
                { value: 'teacher', label: 'Professor (criar e publicar cursos)' },
              ]}
            />
            <TextInput
              label="Senha"
              type="password"
              isRequired
              value={password}
              onChange={setPassword}
              placeholder="Mínimo de 6 caracteres"
              status={errors.password ? { type: 'error', message: errors.password } : undefined}
            />
            <TextInput
              label="Confirmar senha"
              type="password"
              isRequired
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Repita sua senha"
              status={
                errors.confirmPassword
                  ? { type: 'error', message: errors.confirmPassword }
                  : undefined
              }
            />
            <CheckboxInput
              label="Concordo com os Termos de Uso e a Política de Privacidade da plataforma"
              value={acceptTerms}
              onChange={setAcceptTerms}
              status={errors.terms ? { type: 'error', message: errors.terms } : undefined}
            />
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Criar Minha Conta"
              isLoading={isSubmitting}
              isDisabled={isSubmitting}
            />
          </FormLayout>
        </form>

        <Text size="sm" color="secondary">
          Já possui uma conta?{' '}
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
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isValidEmail(email)) {
      setFieldError('Informe um endereço de e-mail válido.');
      return;
    }
    setFieldError(null);
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const res = await services.auth.requestPasswordRecovery(email);
      setSuccessMessage(res.message);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Não foi possível solicitar a recuperação de senha.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Recuperar Senha</Heading>
          <Text size="sm" color="secondary">
            Informe o e-mail da sua conta para receber o link seguro de redefinição de senha.
          </Text>
        </VStack>

        {successMessage && (
          <Banner status="success" title="E-mail enviado" description={successMessage} />
        )}

        {submitError && (
          <Banner status="error" title="Falha no envio" description={submitError} />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <FormLayout>
            <TextInput
              label="E-mail da conta"
              type="email"
              isRequired
              value={email}
              onChange={setEmail}
              placeholder="voce@exemplo.com"
              status={fieldError ? { type: 'error', message: fieldError } : undefined}
            />
            <Button
              type="submit"
              variant="primary"
              width="100%"
              label="Enviar Link de Recuperação"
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
  const [submitError, setSubmitError] = useState<string | null>(null);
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
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await services.auth.resetPassword(password);
      setDoneMessage(res.message);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Não foi possível redefinir a senha. Acesse novamente pelo link enviado ao seu e-mail.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Redefinir Senha</Heading>
          <Text size="sm" color="secondary">
            Defina sua nova senha de acesso ao Cortex.
          </Text>
        </VStack>

        {doneMessage && (
          <Banner
            status="success"
            title="Senha atualizada"
            description={doneMessage}
            endContent={<Button size="sm" variant="primary" label="Ir para Login" href="/login" />}
          />
        )}

        {submitError && (
          <Banner status="error" title="Não foi possível redefinir" description={submitError} />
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
              label="Salvar Nova Senha"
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
    void logout().finally(() => setDone(true));
  }, [logout]);

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="check" size="lg" color="success" />}
        title={done ? 'Sessão encerrada' : 'Encerrando sessão...'}
        description="Você saiu da sua conta com segurança."
        actions={
          <HStack gap={2}>
            <Button variant="primary" label="Entrar Novamente" href="/login" />
            <Button variant="secondary" label="Ir para Início" href="/" />
          </HStack>
        }
      />
    </Card>
  );
}

export function AccessDeniedPage() {
  const { currentUser } = useAuth();
  const location = useLocation();
  const state = (location.state ?? {}) as {
    attemptedPath?: string;
  };

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="warning" size="lg" color="error" />}
        title="Acesso Restrito"
        description={
          currentUser?.status === 'suspended'
            ? 'Sua conta encontra-se suspensa no momento. Entre em contato com o suporte administrativo.'
            : currentUser
              ? `Sua conta (${roleLabelMap[currentUser.role]}) não possui permissão para acessar ${
                  state.attemptedPath ?? 'esta área'
                }.`
              : 'Faça login com uma conta autorizada para acessar esta área.'
        }
        actions={
          <HStack gap={2} wrap="wrap">
            {currentUser && currentUser.status === 'active' ? (
              <Button
                variant="primary"
                label="Voltar ao Meu Painel"
                href={ROLE_DEFAULT_PATH[currentUser.role]}
              />
            ) : (
              <Button variant="primary" label="Fazer Login" href="/login" />
            )}
            <Button variant="secondary" label="Ir para o Catálogo" href="/catalogo" />
          </HStack>
        }
      />
    </Card>
  );
}

export function SessionExpiredPage() {
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const loginHref = redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login';

  return (
    <Card padding={5}>
      <EmptyState
        icon={<Icon icon="clock" size="lg" color="warning" />}
        title="Sessão Expirada"
        description="Por segurança, sua sessão expirou. Entre novamente para continuar de onde parou."
        actions={
          <HStack gap={2} wrap="wrap">
            <Button variant="primary" label="Entrar Novamente" href={loginHref} />
            <Button variant="secondary" label="Ir para o Início" href="/" />
          </HStack>
        }
      />
    </Card>
  );
}
