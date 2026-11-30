import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { DataTable } from '@/components/common/DataTable';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  courseStatusLabelMap,
  enrollmentStatusLabelMap,
  formatDateTimePtBr,
} from '@/lib/formatters';
import { validateRequired } from '@/lib/validators';
import { services } from '@/services/service-registry';
import type {
  AuditLogEntry,
  Badge as BadgeEntity,
  BadgeCriteriaType,
  CourseStatus,
  PlatformSettings,
  User,
} from '@/types/domain.types';
import type {
  CategoryListItem,
  CourseSummary,
  EnrollmentRecord,
} from '@/types/dto.types';

const statusVariantMap = {
  published: 'success',
  draft: 'warning',
  archived: 'neutral',
} as const;

export function AdminCoursesPage() {
  const { demoVersion } = useAuth();
  const showToast = useToast();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CourseStatus | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.courses.listAllCoursesForAdmin({
        search,
        status: statusFilter,
      });
      setCourses(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar cursos.');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses, demoVersion]);

  async function handleStatusChange(courseId: string, nextStatus: CourseStatus) {
    try {
      await services.courses.updateCourseStatus(courseId, nextStatus);
      showToast({
        body: `Status alterado para ${courseStatusLabelMap[nextStatus]}.`,
        type: 'info',
      });
      await loadCourses();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao atualizar status.',
        type: 'error',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteId) return;
    await services.courses.deleteCourse(deleteId);
    setDeleteId(null);
    showToast({ body: 'Curso removido da base simulada.', type: 'info' });
    await loadCourses();
  }

  const columns = [
    {
      key: 'title',
      header: 'Curso',
      renderCell: (c: CourseSummary) => (
        <VStack gap={0.5}>
          <Text weight="medium">{c.title}</Text>
          <Text size="xsm" color="secondary">
            {c.categoryName} • {c.teacherName}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      renderCell: (c: CourseSummary) => (
        <Badge label={courseStatusLabelMap[c.status]} variant={statusVariantMap[c.status]} />
      ),
    },
    {
      key: 'counts',
      header: 'Conteúdo',
      renderCell: (c: CourseSummary) => `${c.modulesCount} mód. / ${c.lessonsCount} aulas`,
    },
    {
      key: 'actions',
      header: 'Governança',
      renderCell: (c: CourseSummary) => (
        <HStack gap={1} wrap="wrap">
          {c.status !== 'published' && (
            <Button
              size="sm"
              variant="primary"
              label="Publicar"
              onClick={() => void handleStatusChange(c.id, 'published')}
            />
          )}
          {c.status !== 'archived' && (
            <Button
              size="sm"
              variant="secondary"
              label="Arquivar"
              onClick={() => void handleStatusChange(c.id, 'archived')}
            />
          )}
          <Button
            size="sm"
            variant="destructive"
            label="Excluir"
            onClick={() => setDeleteId(c.id)}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Gestão Global de Cursos"
        subtitle="Administre todos os cursos da plataforma (publicados, rascunhos e arquivados)."
      />

      <Card padding={4}>
        <Grid columns={{ minWidth: 220 }} gap={3}>
          <TextInput
            label="Buscar curso ou professor"
            startIcon="search"
            hasClear
            value={search}
            onChange={setSearch}
          />
          <Selector
            label="Status"
            value={statusFilter}
            onChange={(val) => setStatusFilter((val as CourseStatus | 'all') ?? 'all')}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'published', label: 'Publicados' },
              { value: 'draft', label: 'Rascunhos' },
              { value: 'archived', label: 'Arquivados' },
            ]}
          />
        </Grid>
      </Card>

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={courses.length === 0}
        onRetry={() => void loadCourses()}
      >
        <Card padding={3}>
          <DataTable data={courses} columns={columns} idKey="id" hasHover />
        </Card>
      </DataStateWrapper>

      <ConfirmActionDialog
        isOpen={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Excluir curso simulado?"
        description="Esta ação remove o curso, seus módulos, aulas e matrículas associadas na demonstração."
        confirmLabel="Excluir Curso"
        onConfirm={handleConfirmDelete}
      />
    </VStack>
  );
}

export function AdminCategoriesPage() {
  const { demoVersion } = useAuth();
  const showToast = useToast();
  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [nameError, setNameError] = useState<string | undefined>();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setCategories(await services.courses.listCategories());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar categorias.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories, demoVersion]);

  function openNew() {
    setEditingId(undefined);
    setName('');
    setDescription('');
    setIsActive(true);
    setNameError(undefined);
    setIsDialogOpen(true);
  }

  function openEdit(cat: CategoryListItem) {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setIsActive(cat.isActive);
    setNameError(undefined);
    setIsDialogOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const err = validateRequired(name, 'Nome da categoria');
    setNameError(err);
    if (err) return;

    await services.courses.upsertCategory({
      id: editingId,
      name,
      description,
      iconName: 'viewColumns',
      isActive,
    });
    setIsDialogOpen(false);
    showToast({ body: 'Categoria salva na demonstração.', type: 'info' });
    await loadCategories();
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await services.courses.deleteCategory(deleteId);
      showToast({ body: 'Categoria removida.', type: 'info' });
      await loadCategories();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Não foi possível excluir categoria.',
        type: 'error',
      });
    } finally {
      setDeleteId(null);
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Categoria',
      renderCell: (c: CategoryListItem) => (
        <VStack gap={0.5}>
          <Text weight="medium">{c.name}</Text>
          <Text size="xsm" color="secondary">
            {c.description}
          </Text>
        </VStack>
      ),
    },
    { key: 'publishedCoursesCount', header: 'Cursos Publicados' },
    {
      key: 'isActive',
      header: 'Status',
      renderCell: (c: CategoryListItem) => (
        <Badge label={c.isActive ? 'Ativa' : 'Inativa'} variant={c.isActive ? 'success' : 'neutral'} />
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (c: CategoryListItem) => (
        <HStack gap={1}>
          <Button size="sm" variant="secondary" label="Editar" onClick={() => openEdit(c)} />
          <Button
            size="sm"
            variant="destructive"
            label="Excluir"
            onClick={() => setDeleteId(c.id)}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Gestão de Categorias"
        subtitle="Organize as áreas de conhecimento exibidas no catálogo."
        actions={<Button variant="primary" label="Nova Categoria" onClick={openNew} />}
      />

      <DataStateWrapper isLoading={isLoading} error={error} onRetry={() => void loadCategories()}>
        <Card padding={3}>
          <DataTable data={categories} columns={columns} idKey="id" hasHover />
        </Card>
      </DataStateWrapper>

      <Dialog isOpen={isDialogOpen} onOpenChange={setIsDialogOpen} width={460}>
        <DialogHeader
          title={editingId ? 'Editar Categoria' : 'Nova Categoria'}
          onOpenChange={setIsDialogOpen}
        />
        <form onSubmit={(e) => void handleSave(e)} noValidate>
          <FormLayout>
            <TextInput
              label="Nome"
              isRequired
              value={name}
              onChange={setName}
              status={nameError ? { type: 'error', message: nameError } : undefined}
            />
            <TextArea label="Descrição" rows={3} value={description} onChange={setDescription} />
            <CheckboxInput label="Categoria ativa no catálogo" value={isActive} onChange={setIsActive} />
            <HStack hAlign="end" gap={2}>
              <Button variant="ghost" label="Cancelar" onClick={() => setIsDialogOpen(false)} />
              <Button type="submit" variant="primary" label="Salvar" />
            </HStack>
          </FormLayout>
        </form>
      </Dialog>

      <ConfirmActionDialog
        isOpen={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Excluir categoria?"
        description="Categorias com cursos vinculados são protegidas contra exclusão acidental."
        confirmLabel="Excluir"
        onConfirm={handleDelete}
      />
    </VStack>
  );
}

export function AdminBadgesPage() {
  const { demoVersion } = useAuth();
  const showToast = useToast();
  const [badges, setBadges] = useState<BadgeEntity[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rarity, setRarity] = useState<BadgeEntity['rarity']>('rare');
  const [criteriaType, setCriteriaType] = useState<BadgeCriteriaType>('course_completion');
  const [criteriaCourseId, setCriteriaCourseId] = useState('');
  const [criteriaTargetCount, setCriteriaTargetCount] = useState(1);
  const [titleErr, setTitleErr] = useState<string | undefined>();

  const [awardStudentId, setAwardStudentId] = useState('');
  const [awardBadgeId, setAwardBadgeId] = useState('');

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [badgeList, courseList, studentList] = await Promise.all([
        services.badges.listAllBadges(),
        services.courses.listAllCoursesForAdmin(),
        services.users.listUsers({ role: 'student' }),
      ]);
      setBadges(badgeList);
      setCourses(courseList);
      setStudents(studentList);
      if (studentList[0]) setAwardStudentId((prev) => prev || studentList[0].id);
      if (badgeList[0]) setAwardBadgeId((prev) => prev || badgeList[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar badges.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, demoVersion]);

  async function handleCreateBadge(e: FormEvent) {
    e.preventDefault();
    const err = validateRequired(title, 'Título do badge');
    setTitleErr(err);
    if (err) return;

    await services.badges.upsertBadge({
      title,
      description: description || 'Conquista configurada pelo administrador.',
      iconName: 'success',
      rarity,
      criteriaType,
      criteriaCourseId: criteriaType === 'course_completion' ? criteriaCourseId : undefined,
      criteriaTargetCount,
    });
    setIsCreateOpen(false);
    setTitle('');
    setDescription('');
    showToast({ body: 'Badge criado no catálogo de conquistas.', type: 'info' });
    await loadAll();
  }

  async function handleManualAward() {
    if (!awardStudentId || !awardBadgeId) return;
    await services.badges.awardBadgeManually(awardStudentId, awardBadgeId);
    showToast({ body: 'Badge concedido manualmente em modo demonstração.', type: 'info' });
  }

  const columns = [
    {
      key: 'title',
      header: 'Badge',
      renderCell: (b: BadgeEntity) => (
        <VStack gap={0.5}>
          <Text weight="medium">{b.title}</Text>
          <Text size="xsm" color="secondary">
            {b.description}
          </Text>
        </VStack>
      ),
    },
    { key: 'rarity', header: 'Raridade' },
    { key: 'criteriaType', header: 'Critério' },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (b: BadgeEntity) => (
        <Button
          size="sm"
          variant="destructive"
          label="Remover"
          onClick={() => void services.badges.deleteBadge(b.id).then(loadAll)}
        />
      ),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Gestão de Badges"
        subtitle="Configure medalhas e regras de desbloqueio (concessão real server-side planejada para a Etapa 2)."
        actions={
          <Button variant="primary" label="Novo Badge" onClick={() => setIsCreateOpen(true)} />
        }
      />

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={3}>Concessão Manual Simulada (Testes)</Heading>
          <HStack gap={3} vAlign="end" wrap="wrap">
            <Selector
              label="Aluno"
              width={280}
              value={awardStudentId}
              onChange={(val) => setAwardStudentId(val ?? '')}
              options={students.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Selector
              label="Badge"
              width={280}
              value={awardBadgeId}
              onChange={(val) => setAwardBadgeId(val ?? '')}
              options={badges.map((b) => ({ value: b.id, label: b.title }))}
            />
            <Button
              variant="secondary"
              label="Conceder Badge (Demo)"
              onClick={() => void handleManualAward()}
            />
          </HStack>
        </VStack>
      </Card>

      <DataStateWrapper isLoading={isLoading} error={error} onRetry={() => void loadAll()}>
        <Card padding={3}>
          <DataTable data={badges} columns={columns} idKey="id" hasHover />
        </Card>
      </DataStateWrapper>

      <Dialog isOpen={isCreateOpen} onOpenChange={setIsCreateOpen} width={480}>
        <DialogHeader title="Criar Novo Badge" onOpenChange={setIsCreateOpen} />
        <form onSubmit={(e) => void handleCreateBadge(e)} noValidate>
          <FormLayout>
            <TextInput
              label="Título"
              isRequired
              value={title}
              onChange={setTitle}
              status={titleErr ? { type: 'error', message: titleErr } : undefined}
            />
            <TextArea label="Descrição" rows={2} value={description} onChange={setDescription} />
            <Grid columns={2} gap={3}>
              <Selector
                label="Raridade"
                value={rarity}
                onChange={(val) => setRarity((val as BadgeEntity['rarity']) ?? 'rare')}
                options={[
                  { value: 'common', label: 'Comum' },
                  { value: 'rare', label: 'Raro' },
                  { value: 'epic', label: 'Épico' },
                  { value: 'legendary', label: 'Lendário' },
                ]}
              />
              <Selector
                label="Critério"
                value={criteriaType}
                onChange={(val) =>
                  setCriteriaType((val as BadgeCriteriaType) ?? 'course_completion')
                }
                options={[
                  { value: 'course_completion', label: 'Concluir Curso Específico' },
                  { value: 'courses_count', label: 'Concluir N Cursos' },
                  { value: 'first_lesson', label: 'Primeira Aula' },
                  { value: 'manual', label: 'Concessão Manual' },
                ]}
              />
            </Grid>
            {criteriaType === 'course_completion' && (
              <Selector
                label="Curso vinculado"
                value={criteriaCourseId}
                onChange={(val) => setCriteriaCourseId(val ?? '')}
                options={courses.map((c) => ({ value: c.id, label: c.title }))}
              />
            )}
            {criteriaType === 'courses_count' && (
              <NumberInput
                label="Meta de cursos concluídos"
                min={1}
                max={20}
                isIntegerOnly
                value={criteriaTargetCount}
                onChange={setCriteriaTargetCount}
              />
            )}
            <HStack hAlign="end" gap={2}>
              <Button variant="ghost" label="Cancelar" onClick={() => setIsCreateOpen(false)} />
              <Button type="submit" variant="primary" label="Criar Badge" />
            </HStack>
          </FormLayout>
        </form>
      </Dialog>
    </VStack>
  );
}

export function AdminModerationPage() {
  const { demoVersion } = useAuth();
  const showToast = useToast();
  const [draftCourses, setDraftCourses] = useState<CourseSummary[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const drafts = await services.courses.listAllCoursesForAdmin({ status: 'draft' });
      setDraftCourses(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar fila de moderação.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue, demoVersion]);

  async function handleApprove(courseId: string) {
    try {
      await services.courses.updateCourseStatus(
        courseId,
        'published',
        notes[courseId] || 'Aprovado pela moderação administrativa.',
      );
      showToast({ body: 'Curso aprovado e publicado no catálogo!', type: 'info' });
      await loadQueue();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao aprovar curso.',
        type: 'error',
      });
    }
  }

  async function handleArchive(courseId: string) {
    await services.courses.updateCourseStatus(
      courseId,
      'archived',
      notes[courseId] || 'Devolvido/arquivado pela moderação.',
    );
    showToast({ body: 'Curso arquivado pela moderação.', type: 'info' });
    await loadQueue();
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Moderação de Cursos"
        subtitle="Revise cursos em rascunho antes ou depois da submissão docente."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={draftCourses.length === 0}
        emptyTitle="Fila de moderação limpa"
        emptyDescription="Não há cursos em rascunho aguardando revisão no momento."
        onRetry={() => void loadQueue()}
      >
        <VStack gap={3}>
          {draftCourses.map((course) => (
            <Card key={course.id} padding={4}>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <VStack gap={0.5}>
                    <Heading level={3}>{course.title}</Heading>
                    <Text size="sm" color="secondary">
                      Instrutor: {course.teacherName} • {course.modulesCount} módulo(s) •{' '}
                      {course.lessonsCount} aula(s)
                    </Text>
                  </VStack>
                  <Badge label="Rascunho pendente" variant="warning" />
                </HStack>

                {course.moderationNote && (
                  <Banner status="info" title="Nota atual" description={course.moderationNote} />
                )}

                <TextInput
                  label="Parecer da moderação"
                  value={notes[course.id] ?? ''}
                  onChange={(val) => setNotes((prev) => ({ ...prev, [course.id]: val }))}
                  placeholder="Opcional: registre observações para o professor..."
                />

                <HStack gap={2} wrap="wrap">
                  <Button
                    variant="primary"
                    label="Aprovar e Publicar"
                    onClick={() => void handleApprove(course.id)}
                  />
                  <Button
                    variant="secondary"
                    label="Arquivar"
                    onClick={() => void handleArchive(course.id)}
                  />
                </HStack>
              </VStack>
            </Card>
          ))}
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function AdminEnrollmentsPage() {
  const { demoVersion } = useAuth();
  const showToast = useToast();
  const [records, setRecords] = useState<EnrollmentRecord[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const loadEnrollments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [enrList, studentList, courseList] = await Promise.all([
        services.enrollments.listAllEnrollments(),
        services.users.listUsers({ role: 'student', status: 'active' }),
        services.courses.listPublicCourses(),
      ]);
      setRecords(enrList);
      setStudents(studentList);
      setCourses(courseList);
      if (studentList[0]) setSelectedStudentId((prev) => prev || studentList[0].id);
      if (courseList[0]) setSelectedCourseId((prev) => prev || courseList[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar matrículas.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments, demoVersion]);

  async function handleManualEnroll() {
    if (!selectedStudentId || !selectedCourseId) return;
    try {
      await services.enrollments.enrollStudent(selectedStudentId, selectedCourseId);
      showToast({ body: 'Matrícula simulada criada pelo administrador.', type: 'info' });
      await loadEnrollments();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao matricular.',
        type: 'error',
      });
    }
  }

  async function handleCancel(enrollmentId: string) {
    await services.enrollments.cancelEnrollment(enrollmentId);
    showToast({ body: 'Matrícula cancelada.', type: 'info' });
    await loadEnrollments();
  }

  const columns = [
    {
      key: 'student',
      header: 'Aluno',
      renderCell: (r: EnrollmentRecord) => r.student.name,
    },
    {
      key: 'course',
      header: 'Curso',
      renderCell: (r: EnrollmentRecord) => r.course.title,
    },
    {
      key: 'status',
      header: 'Status',
      renderCell: (r: EnrollmentRecord) => (
        <Badge
          label={enrollmentStatusLabelMap[r.enrollment.status]}
          variant={
            r.enrollment.status === 'completed'
              ? 'success'
              : r.enrollment.status === 'active'
                ? 'info'
                : 'neutral'
          }
        />
      ),
    },
    {
      key: 'progress',
      header: 'Progresso',
      renderCell: (r: EnrollmentRecord) => (
        <ProgressBar
          label="Progresso"
          isLabelHidden
          value={r.progress.percentage}
          hasValueLabel
        />
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (r: EnrollmentRecord) =>
        r.enrollment.status !== 'cancelled' ? (
          <Button
            size="sm"
            variant="destructive"
            label="Cancelar"
            onClick={() => void handleCancel(r.enrollment.id)}
          />
        ) : (
          <Text size="xsm" color="secondary">
            Cancelada
          </Text>
        ),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Gestão de Matrículas"
        subtitle="Consulte, crie manualmente ou cancele matrículas simuladas."
      />

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={3}>Matricular Aluno Manualmente</Heading>
          <HStack gap={3} vAlign="end" wrap="wrap">
            <Selector
              label="Aluno"
              width={280}
              value={selectedStudentId}
              onChange={(val) => setSelectedStudentId(val ?? '')}
              options={students.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Selector
              label="Curso publicado"
              width={320}
              value={selectedCourseId}
              onChange={(val) => setSelectedCourseId(val ?? '')}
              options={courses.map((c) => ({ value: c.id, label: c.title }))}
            />
            <Button
              variant="primary"
              label="Efetuar Matrícula (Demo)"
              onClick={() => void handleManualEnroll()}
            />
          </HStack>
        </VStack>
      </Card>

      <DataStateWrapper isLoading={isLoading} error={error} onRetry={() => void loadEnrollments()}>
        <Card padding={3}>
          <DataTable data={records} columns={columns} idKey={(r) => r.enrollment.id} hasHover />
        </Card>
      </DataStateWrapper>
    </VStack>
  );
}

export function AdminLogsPage() {
  const { demoVersion } = useAuth();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setLogs(await services.users.listAuditLogs());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar logs simulados.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, demoVersion]);

  const columns = [
    {
      key: 'timestamp',
      header: 'Data/Hora',
      renderCell: (l: AuditLogEntry) => formatDateTimePtBr(l.timestamp),
    },
    {
      key: 'action',
      header: 'Evento',
      renderCell: (l: AuditLogEntry) => <Badge label={l.action} variant="neutral" />,
    },
    { key: 'actorName', header: 'Ator' },
    { key: 'details', header: 'Detalhes' },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Logs Simulados de Auditoria"
        subtitle="Todas as ações realizadas durante a demonstração são registradas aqui em memória."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={logs.length === 0}
        onRetry={() => void loadLogs()}
      >
        <Card padding={3}>
          <DataTable data={logs} columns={columns} idKey="id" hasHover />
        </Card>
      </DataStateWrapper>
    </VStack>
  );
}

export function AdminSettingsPage() {
  const showToast = useToast();
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void services.users.getPlatformSettings().then((data) => {
      setSettings(data);
      setIsLoading(false);
    });
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings || isSaving) return;
    setIsSaving(true);
    try {
      const updated = await services.users.updatePlatformSettings(settings);
      setSettings(updated);
      showToast({ body: 'Configurações simuladas salvas.', type: 'info' });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Configurações da Plataforma (Demo)"
        subtitle="Parâmetros visuais da demonstração. Configurações reais de infraestrutura pertencem à Etapa 2."
      />

      <DataStateWrapper isLoading={isLoading} isEmpty={!settings}>
        {settings && (
          <Card padding={5} maxWidth={720}>
            <form onSubmit={(e) => void handleSave(e)}>
              <FormLayout>
                <TextInput
                  label="Nome da plataforma"
                  value={settings.platformName}
                  onChange={(val) => setSettings({ ...settings, platformName: val })}
                />
                <Switch
                  label="Permitir autocadastro visual"
                  description="Exibe a opção de criar conta simulada para visitantes."
                  value={settings.allowSelfRegistration}
                  onChange={(val) => setSettings({ ...settings, allowSelfRegistration: val })}
                />
                <Switch
                  label="Exigir moderação antes da publicação"
                  description="Regra demonstrativa para fluxo editorial administrativo."
                  value={settings.requireModerationBeforePublish}
                  onChange={(val) =>
                    setSettings({ ...settings, requireModerationBeforePublish: val })
                  }
                />
                <Switch
                  label="Matrículas abertas no modo demonstração"
                  description="Permite que qualquer aluno demo se matricule com 1 clique."
                  value={settings.openDemoEnrollments}
                  onChange={(val) => setSettings({ ...settings, openDemoEnrollments: val })}
                />
                <Button
                  type="submit"
                  variant="primary"
                  label="Salvar Configurações"
                  isLoading={isSaving}
                  isDisabled={isSaving}
                />
              </FormLayout>
            </form>
          </Card>
        )}
      </DataStateWrapper>
    </VStack>
  );
}
