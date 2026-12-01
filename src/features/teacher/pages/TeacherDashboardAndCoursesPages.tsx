import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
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
import { courseStatusLabelMap, formatDatePtBr } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { CourseStatus } from '@/types/domain.types';
import type {
  CourseSummary,
  EnrollmentWithStudent,
  TeacherDashboardMetrics,
} from '@/types/dto.types';

const statusVariantMap = {
  published: 'success',
  draft: 'warning',
  archived: 'neutral',
} as const;

export function TeacherDashboardPage() {
  const { currentUser } = useAuth();
  const [metrics, setMetrics] = useState<TeacherDashboardMetrics | null>(null);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const [m, c] = await Promise.all([
        services.progress.getTeacherMetrics(currentUser.id),
        services.courses.listTeacherCourses(currentUser.id),
      ]);
      setMetrics(m);
      setCourses(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar painel do professor.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <VStack gap={5}>
      <PageHeader
        title={`Estúdio Docente — ${currentUser?.name ?? 'Professor'}`}
        subtitle="Crie cursos, estruture módulos, anexe materiais complementares e acompanhe o engajamento das suas turmas."
        actions={
          <Button variant="primary" label="Criar Novo Curso" href="/professor/cursos/novo" />
        }
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={false}
        onRetry={() => void loadData()}
      >
        <VStack gap={5}>
          {metrics && (
            <Grid columns={{ minWidth: 190 }} gap={4}>
              <StatMetricCard
                label="Meus Cursos"
                value={metrics.totalCourses}
                helperText={`${metrics.publishedCourses} publicado(s) • ${metrics.draftCourses} rascunho(s)`}
                badgeLabel="Catálogo"
                badgeVariant="purple"
              />
              <StatMetricCard
                label="Alunos Únicos"
                value={metrics.totalUniqueStudents}
                helperText={`${metrics.totalEnrollments} matrícula(s) ativa(s)`}
                badgeLabel="Engajamento"
                badgeVariant="info"
              />
              <StatMetricCard
                label="Conclusão Média"
                value={`${metrics.averageCompletionRate}%`}
                helperText="Média entre alunos matriculados"
                badgeLabel="Progresso"
                badgeVariant="success"
              />
              <StatMetricCard
                label="Arquivados"
                value={metrics.archivedCourses}
                helperText="Cursos fora do catálogo ativo"
              />
            </Grid>
          )}

          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center">
              <Heading level={2}>Seus Cursos Recentes</Heading>
              <Button variant="ghost" label="Gerenciar todos" href="/professor/cursos" />
            </HStack>

            {courses.length === 0 ? (
              <Card padding={4}>
                <VStack gap={2}>
                  <Text color="secondary">Você ainda não criou cursos.</Text>
                  <HStack>
                    <Button
                      variant="primary"
                      label="Criar Primeiro Curso"
                      href="/professor/cursos/novo"
                    />
                  </HStack>
                </VStack>
              </Card>
            ) : (
              <Grid columns={{ minWidth: 280 }} gap={4}>
                {courses.slice(0, 4).map((course) => (
                  <Card key={course.id} padding={4}>
                    <VStack gap={3} height="100%" vAlign="between">
                      <VStack gap={2}>
                        <HStack hAlign="between" vAlign="center">
                          <Badge label={course.categoryName} variant="purple" />
                          <Badge
                            label={courseStatusLabelMap[course.status]}
                            variant={statusVariantMap[course.status]}
                          />
                        </HStack>
                        <Heading level={3}>{course.title}</Heading>
                        <Text size="sm" color="secondary">
                          {course.modulesCount} módulo(s) • {course.lessonsCount} aula(s) •{' '}
                          {course.enrolledStudentsCount} aluno(s)
                        </Text>
                      </VStack>
                      <HStack gap={2} wrap="wrap">
                        <Button
                          size="sm"
                          variant="primary"
                          label="Módulos & Aulas"
                          href={`/professor/cursos/${course.id}/estrutura`}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Editar"
                          href={`/professor/cursos/${course.id}/editar`}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          label="Preview"
                          href={`/professor/cursos/${course.id}/preview`}
                        />
                      </HStack>
                    </VStack>
                  </Card>
                ))}
              </Grid>
            )}
          </VStack>
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function TeacherCoursesPage() {
  const { currentUser } = useAuth();
  const showToast = useToast();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<CourseStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.courses.listTeacherCourses(currentUser.id, {
        status: statusFilter,
        search,
      });
      setCourses(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar cursos do professor.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, statusFilter, search]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  async function handleStatusToggle(course: CourseSummary, nextStatus: CourseStatus) {
    try {
      await services.courses.updateCourseStatus(course.id, nextStatus);
      showToast({
        body: `Status do curso "${course.title}" alterado para ${courseStatusLabelMap[nextStatus]}.`,
        type: 'info',
      });
      await loadCourses();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao alterar status.',
        type: 'error',
      });
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Meus Cursos"
        subtitle="Gerencie rascunhos, publicações ativas e estrutura curricular."
        actions={<Button variant="primary" label="Novo Curso" href="/professor/cursos/novo" />}
      />

      <Card padding={4}>
        <HStack gap={3} hAlign="between" vAlign="end" wrap="wrap">
          <TextInput
            label="Buscar curso"
            placeholder="Título ou categoria..."
            startIcon="search"
            hasClear
            value={search}
            onChange={setSearch}
            width={300}
          />
          <SegmentedControl
            label="Filtrar por status"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as CourseStatus | 'all')}
          >
            <SegmentedControlItem value="all" label="Todos" />
            <SegmentedControlItem value="published" label="Publicados" />
            <SegmentedControlItem value="draft" label="Rascunhos" />
            <SegmentedControlItem value="archived" label="Arquivados" />
          </SegmentedControl>
        </HStack>
      </Card>

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={courses.length === 0}
        emptyTitle="Nenhum curso encontrado"
        emptyDescription="Crie um novo curso ou ajuste os filtros selecionados."
        emptyAction={<Button variant="primary" label="Criar Curso" href="/professor/cursos/novo" />}
        onRetry={() => void loadCourses()}
      >
        <VStack gap={3}>
          {courses.map((course) => (
            <Card key={course.id} padding={4}>
              <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                <VStack gap={1} maxWidth={560}>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Badge
                      label={courseStatusLabelMap[course.status]}
                      variant={statusVariantMap[course.status]}
                    />
                    <Badge label={course.categoryName} variant="neutral" />
                    <Text size="xsm" color="secondary">
                      Atualizado em {formatDatePtBr(course.updatedAt)}
                    </Text>
                  </HStack>
                  <Heading level={3}>{course.title}</Heading>
                  <Text size="sm" color="secondary">
                    {course.modulesCount} módulo(s) • {course.lessonsCount} aula(s) •{' '}
                    {course.enrolledStudentsCount} aluno(s)
                  </Text>
                </VStack>

                <HStack gap={2} wrap="wrap">
                  <Button
                    size="sm"
                    variant="primary"
                    label="Estrutura"
                    href={`/professor/cursos/${course.id}/estrutura`}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    label="Editar"
                    href={`/professor/cursos/${course.id}/editar`}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    label="Preview"
                    href={`/professor/cursos/${course.id}/preview`}
                  />
                  {course.status !== 'published' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Publicar"
                      onClick={() => void handleStatusToggle(course, 'published')}
                    />
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      label="Arquivar"
                      onClick={() => void handleStatusToggle(course, 'archived')}
                    />
                  )}
                </HStack>
              </HStack>
            </Card>
          ))}
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function TeacherStudentsPage() {
  const { currentUser } = useAuth();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [rows, setRows] = useState<Array<EnrollmentWithStudent & { courseTitle: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const teacherCourses = await services.courses.listTeacherCourses(currentUser.id);
      setCourses(teacherCourses);
      const targetCourses =
        selectedCourseId === 'all'
          ? teacherCourses
          : teacherCourses.filter((c) => c.id === selectedCourseId);

      const enrollmentsPerCourse = await Promise.all(
        targetCourses.map(async (c) => {
          const list = await services.enrollments.listCourseEnrollments(c.id);
          return list.map((item) => ({ ...item, courseTitle: c.title }));
        }),
      );
      setRows(enrollmentsPerCourse.flat());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar alunos.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, selectedCourseId]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const columns = [
    {
      key: 'student',
      header: 'Aluno',
      renderCell: (row: EnrollmentWithStudent & { courseTitle: string }) => (
        <VStack gap={0.5}>
          <Text weight="medium">{row.student.name}</Text>
          <Text size="xsm" color="secondary">
            {row.student.email}
          </Text>
        </VStack>
      ),
    },
    { key: 'courseTitle', header: 'Curso' },
    {
      key: 'progress',
      header: 'Progresso',
      renderCell: (row: EnrollmentWithStudent & { courseTitle: string }) => (
        <ProgressBar
          label={`Progresso de ${row.student.name}`}
          isLabelHidden
          value={row.progress.percentage}
          hasValueLabel
          variant={row.progress.isCompleted ? 'success' : 'accent'}
        />
      ),
    },
    {
      key: 'lastAccess',
      header: 'Último Acesso',
      renderCell: (row: EnrollmentWithStudent & { courseTitle: string }) =>
        formatDatePtBr(row.enrollment.lastAccessedAt ?? row.enrollment.enrolledAt),
    },
  ];

  return (
    <VStack gap={5}>
      <PageHeader
        title="Alunos Matriculados"
        subtitle="Acompanhe o progresso individual dos alunos em seus cursos."
      />

      <Selector
        label="Filtrar por curso"
        width={360}
        value={selectedCourseId}
        onChange={(val) => setSelectedCourseId(val ?? 'all')}
        options={[
          { value: 'all', label: 'Todos os meus cursos' },
          ...courses.map((c) => ({ value: c.id, label: c.title })),
        ]}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={rows.length === 0}
        emptyTitle="Nenhum aluno matriculado"
        emptyDescription="Os alunos que se matricularem nos seus cursos publicados serão exibidos aqui."
        onRetry={() => void loadStudents()}
      >
        <Card padding={3}>
          <DataTable data={rows} columns={columns} idKey={(r) => r.enrollment.id} hasHover />
        </Card>
      </DataStateWrapper>
    </VStack>
  );
}

export function TeacherMetricsPage() {
  const { currentUser } = useAuth();
  const [metrics, setMetrics] = useState<TeacherDashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await services.progress.getTeacherMetrics(currentUser.id);
      setMetrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar indicadores.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Indicadores do Professor"
        subtitle="Métricas agregadas de matrículas, alunos únicos e conclusão por curso."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!metrics || metrics.courseStats.length === 0}
        emptyTitle="Sem dados para indicadores"
        emptyDescription="Crie um curso para acompanhar suas métricas de ensino."
        onRetry={() => void loadMetrics()}
      >
        {metrics && (
          <VStack gap={4}>
            <Grid columns={{ minWidth: 200 }} gap={4}>
              <StatMetricCard label="Total de Matrículas" value={metrics.totalEnrollments} />
              <StatMetricCard label="Alunos Únicos" value={metrics.totalUniqueStudents} />
              <StatMetricCard
                label="Taxa Média de Conclusão"
                value={`${metrics.averageCompletionRate}%`}
              />
            </Grid>

            <Card padding={4}>
              <VStack gap={3}>
                <Heading level={2}>Desempenho por Curso</Heading>
                {metrics.courseStats.map((stat) => (
                  <VStack key={stat.courseId} gap={1}>
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <Text weight="medium">{stat.courseTitle}</Text>
                      <HStack gap={2} vAlign="center">
                        <Badge
                          label={courseStatusLabelMap[stat.status]}
                          variant={statusVariantMap[stat.status]}
                        />
                        <Text size="sm" color="secondary">
                          {stat.studentsCount} aluno(s) • {stat.lessonsCount} aula(s)
                        </Text>
                      </HStack>
                    </HStack>
                    <ProgressBar
                      label={stat.courseTitle}
                      isLabelHidden
                      value={stat.completionRate}
                      hasValueLabel
                    />
                  </VStack>
                ))}
              </VStack>
            </Card>
          </VStack>
        )}
      </DataStateWrapper>
    </VStack>
  );
}
