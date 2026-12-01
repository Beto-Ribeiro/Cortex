import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader } from '@/components/common/PageHeader';
import { StatMetricCard } from '@/components/common/StatMetricCard';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  formatDatePtBr,
  formatDateTimePtBr,
  roleLabelMap,
  userStatusLabelMap,
} from '@/lib/formatters';
import { isValidEmail, validateMinLength, validateRequired } from '@/lib/validators';
import { services } from '@/services/service-registry';
import type { AuditLogEntry, User, UserRole, UserStatus } from '@/types/domain.types';
import type { AdminPlatformMetrics } from '@/types/dto.types';

export function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<AdminPlatformMetrics | null>(null);
  const [recentLogs, setRecentLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [m, logs] = await Promise.all([
        services.progress.getAdminPlatformMetrics(),
        services.users.listAuditLogs(),
      ]);
      setMetrics(m);
      setRecentLogs(logs.slice(0, 5));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar console administrativo.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Console Administrativo"
        subtitle="Visão global da plataforma, moderação curricular, usuários e auditoria."
        actions={
          <HStack gap={2} wrap="wrap">
            <Button variant="secondary" label="Fila de Moderação" href="/admin/moderacao" />
            <Button variant="primary" label="Gerenciar Usuários" href="/admin/usuarios" />
          </HStack>
        }
      />

      <DataStateWrapper isLoading={isLoading} error={error} onRetry={() => void loadDashboard()}>
        {metrics && (
          <VStack gap={5}>
            <Grid columns={{ minWidth: 190 }} gap={4}>
              <StatMetricCard
                label="Usuários Cadastrados"
                value={metrics.totalUsers}
                helperText={`${metrics.studentsCount} alunos • ${metrics.teachersCount} profs • ${metrics.adminsCount} admins`}
                badgeLabel="Pessoas"
                badgeVariant="info"
              />
              <StatMetricCard
                label="Cursos Totais"
                value={metrics.totalCourses}
                helperText={`${metrics.publishedCourses} publicados • ${metrics.draftCourses} rascunhos`}
                badgeLabel="Catálogo"
                badgeVariant="purple"
              />
              <StatMetricCard
                label="Matrículas Ativas/Concl."
                value={metrics.totalEnrollments}
                helperText={`${metrics.completedEnrollments} conclusão(ões)`}
                badgeLabel="Engajamento"
                badgeVariant="success"
              />
              <StatMetricCard
                label="Badges Concedidos"
                value={metrics.totalBadgesAwarded}
                helperText={`${metrics.pendingModerationCount} curso(s) em rascunho`}
                badgeLabel="Moderação"
                badgeVariant="warning"
              />
            </Grid>

            <Card padding={4}>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center">
                  <Heading level={2}>Atividade Recente (Auditoria)</Heading>
                  <Button size="sm" variant="ghost" label="Ver todos os logs" href="/admin/logs" />
                </HStack>
                {recentLogs.length === 0 ? (
                  <Text size="sm" color="secondary">
                    Nenhum evento administrativo registrado até o momento.
                  </Text>
                ) : (
                  <List hasDividers>
                    {recentLogs.map((log) => (
                      <ListItem
                        key={log.id}
                        label={`${log.action} — ${log.actorName}`}
                        description={log.details}
                        endContent={
                          <Text size="xsm" color="secondary">
                            {formatDateTimePtBr(log.timestamp)}
                          </Text>
                        }
                      />
                    ))}
                  </List>
                )}
              </VStack>
            </Card>
          </VStack>
        )}
      </DataStateWrapper>
    </VStack>
  );
}

function UsersManagementView({
  pageTitle,
  pageSubtitle,
  lockedRole,
}: {
  pageTitle: string;
  pageSubtitle: string;
  lockedRole?: UserRole;
}) {
  const { currentUser } = useAuth();
  const showToast = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>(lockedRole ?? 'all');
  const [statusFilter, setStatusFilter] = useState<UserStatus | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>(lockedRole ?? 'student');
  const [newTitle, setNewTitle] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.users.listUsers({
        search,
        role: lockedRole ?? roleFilter,
        status: statusFilter,
      });
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar usuários.');
    } finally {
      setIsLoading(false);
    }
  }, [search, roleFilter, statusFilter, lockedRole]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleToggleStatus(user: User) {
    if (currentUser?.id === user.id) {
      showToast({
        body: 'Você não pode suspender sua própria conta administrativa ativa.',
        type: 'error',
      });
      return;
    }

    const nextStatus: UserStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await services.users.updateUserStatus(user.id, nextStatus);
      showToast({
        body: `Status de ${user.name} alterado para ${userStatusLabelMap[nextStatus]}.`,
        type: 'info',
      });
      await loadUsers();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao atualizar status do usuário.',
        type: 'error',
      });
    }
  }

  async function handleRoleChange(user: User, nextRole: UserRole) {
    if (currentUser?.id === user.id) {
      showToast({
        body: 'Você não pode alterar o perfil da sua própria sessão ativa.',
        type: 'error',
      });
      return;
    }

    try {
      await services.users.updateUserRole(user.id, nextRole);
      showToast({
        body: `Perfil de ${user.name} alterado para ${roleLabelMap[nextRole]}.`,
        type: 'info',
      });
      await loadUsers();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao alterar perfil de acesso.',
        type: 'error',
      });
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    if (isCreating) return;

    const errs: Record<string, string> = {};
    const nameErr = validateRequired(newName, 'Nome');
    if (nameErr) errs.name = nameErr;
    if (!isValidEmail(newEmail)) errs.email = 'E-mail inválido.';
    const passErr = validateMinLength(newPassword, 6, 'Senha inicial');
    if (passErr) errs.password = passErr;

    setFormErrors(errs);
    setCreateError(null);
    if (Object.keys(errs).length > 0) return;

    setIsCreating(true);
    try {
      await services.users.createUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: lockedRole ?? newRole,
        title: newTitle,
      });
      setIsCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewTitle('');
      showToast({ body: 'Usuário criado com sucesso.', type: 'info' });
      await loadUsers();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Erro ao criar usuário.');
    } finally {
      setIsCreating(false);
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Usuário',
      renderCell: (u: User) => (
        <VStack gap={0.5}>
          <Text weight="medium">{u.name}</Text>
          <Text size="xsm" color="secondary">
            {u.email}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'role',
      header: 'Perfil',
      renderCell: (u: User) => (
        <Badge
          label={roleLabelMap[u.role]}
          variant={u.role === 'admin' ? 'warning' : u.role === 'teacher' ? 'purple' : 'info'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      renderCell: (u: User) => (
        <Badge
          label={userStatusLabelMap[u.status]}
          variant={u.status === 'active' ? 'success' : 'error'}
        />
      ),
    },
    {
      key: 'createdAt',
      header: 'Cadastro',
      renderCell: (u: User) => formatDatePtBr(u.createdAt),
    },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (u: User) => (
        <HStack gap={1} wrap="wrap">
          {!lockedRole && currentUser?.id !== u.id && (
            <Button
              size="sm"
              variant="ghost"
              label={u.role === 'student' ? 'Tornar Prof.' : 'Tornar Aluno'}
              onClick={() =>
                void handleRoleChange(u, u.role === 'student' ? 'teacher' : 'student')
              }
            />
          )}
          {currentUser?.id !== u.id && (
            <Button
              size="sm"
              variant={u.status === 'active' ? 'destructive' : 'secondary'}
              label={u.status === 'active' ? 'Suspender' : 'Reativar'}
              onClick={() => void handleToggleStatus(u)}
            />
          )}
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        actions={
          <Button
            variant="primary"
            label="Novo Usuário"
            onClick={() => {
              setCreateError(null);
              setFormErrors({});
              setIsCreateOpen(true);
            }}
          />
        }
      />

      <Card padding={4}>
        <Grid columns={{ minWidth: 200 }} gap={3}>
          <TextInput
            label="Buscar por nome ou e-mail"
            startIcon="search"
            hasClear
            value={search}
            onChange={setSearch}
          />
          {!lockedRole && (
            <Selector
              label="Filtrar por perfil"
              value={roleFilter}
              onChange={(val) => setRoleFilter((val as UserRole | 'all') ?? 'all')}
              options={[
                { value: 'all', label: 'Todos os perfis' },
                { value: 'student', label: 'Alunos' },
                { value: 'teacher', label: 'Professores' },
                { value: 'admin', label: 'Administradores' },
              ]}
            />
          )}
          <Selector
            label="Status"
            value={statusFilter}
            onChange={(val) => setStatusFilter((val as UserStatus | 'all') ?? 'all')}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'active', label: 'Ativos' },
              { value: 'suspended', label: 'Suspensos' },
            ]}
          />
        </Grid>
      </Card>

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={users.length === 0}
        emptyTitle="Nenhum usuário encontrado"
        onRetry={() => void loadUsers()}
      >
        <Card padding={3}>
          <DataTable data={users} columns={columns} idKey="id" hasHover />
        </Card>
      </DataStateWrapper>

      <Dialog isOpen={isCreateOpen} onOpenChange={setIsCreateOpen} width={480}>
        <DialogHeader
          title="Cadastrar Novo Usuário"
          subtitle="Cria a conta de acesso e o perfil correspondente no banco de dados."
          onOpenChange={setIsCreateOpen}
        />
        <form onSubmit={(e) => void handleCreateUser(e)} noValidate>
          <VStack gap={3} paddingBlockStart={2}>
            {createError && (
              <Banner status="error" title="Erro ao criar usuário" description={createError} />
            )}
            <FormLayout>
              <TextInput
                label="Nome completo"
                isRequired
                value={newName}
                onChange={setNewName}
                status={formErrors.name ? { type: 'error', message: formErrors.name } : undefined}
              />
              <TextInput
                label="E-mail"
                type="email"
                isRequired
                value={newEmail}
                onChange={setNewEmail}
                placeholder="usuario@dominio.com"
                status={formErrors.email ? { type: 'error', message: formErrors.email } : undefined}
              />
              <TextInput
                label="Senha inicial"
                type="password"
                isRequired
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Mínimo de 6 caracteres"
                status={
                  formErrors.password ? { type: 'error', message: formErrors.password } : undefined
                }
              />
              {!lockedRole && (
                <Selector
                  label="Perfil"
                  value={newRole}
                  onChange={(val) => setNewRole((val as UserRole) ?? 'student')}
                  options={[
                    { value: 'student', label: 'Aluno' },
                    { value: 'teacher', label: 'Professor' },
                    { value: 'admin', label: 'Administrador' },
                  ]}
                />
              )}
              <TextInput
                label="Título / Cargo (opcional)"
                value={newTitle}
                onChange={setNewTitle}
              />
              <HStack hAlign="end" gap={2}>
                <Button variant="ghost" label="Cancelar" onClick={() => setIsCreateOpen(false)} />
                <Button
                  type="submit"
                  variant="primary"
                  label="Criar Usuário"
                  isLoading={isCreating}
                  isDisabled={isCreating}
                />
              </HStack>
            </FormLayout>
          </VStack>
        </form>
      </Dialog>
    </VStack>
  );
}

export function AdminUsersPage() {
  return (
    <UsersManagementView
      pageTitle="Gestão de Usuários"
      pageSubtitle="Administre contas de alunos, professores e administradores da plataforma."
    />
  );
}

export function AdminTeachersPage() {
  return (
    <UsersManagementView
      pageTitle="Professores"
      pageSubtitle="Corpo docente ativo e habilitado para publicação de cursos."
      lockedRole="teacher"
    />
  );
}

export function AdminStudentsPage() {
  return (
    <UsersManagementView
      pageTitle="Alunos"
      pageSubtitle="Base de estudantes cadastrados na plataforma Cortex."
      lockedRole="student"
    />
  );
}
