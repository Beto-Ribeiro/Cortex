import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { formatDatePtBr } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { EnrollmentWithCourse } from '@/types/dto.types';

export function StudentCoursesPage() {
  const { currentUser, demoVersion } = useAuth();
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([]);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.enrollments.listStudentEnrollments(currentUser.id);
      setEnrollments(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar seus cursos.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses, demoVersion]);

  const filtered = useMemo(() => {
    return enrollments.filter((item) => {
      if (tab === 'in_progress' && (item.progress.isCompleted || item.progress.completedLessons === 0)) {
        return false;
      }
      if (tab === 'not_started' && item.progress.completedLessons > 0) {
        return false;
      }
      if (tab === 'completed' && !item.progress.isCompleted) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.course.title.toLowerCase().includes(q) ||
          item.course.categoryName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrollments, tab, search]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Meus Cursos"
        subtitle="Gerencie todos os cursos em que você está matriculado no modo demonstração."
        actions={<Button variant="primary" label="Explorar Catálogo" href="/catalogo" />}
      />

      <VStack gap={3}>
        <TabList value={tab} onChange={setTab} hasDivider>
          <Tab value="all" label={`Todos (${enrollments.length})`} />
          <Tab
            value="in_progress"
            label={`Em Andamento (${
              enrollments.filter((e) => !e.progress.isCompleted && e.progress.completedLessons > 0)
                .length
            })`}
          />
          <Tab
            value="not_started"
            label={`Não Iniciados (${
              enrollments.filter((e) => e.progress.completedLessons === 0).length
            })`}
          />
          <Tab
            value="completed"
            label={`Concluídos (${enrollments.filter((e) => e.progress.isCompleted).length})`}
          />
        </TabList>

        <TextInput
          label="Filtrar meus cursos"
          isLabelHidden
          placeholder="Buscar por título ou categoria..."
          startIcon="search"
          hasClear
          value={search}
          onChange={setSearch}
        />
      </VStack>

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={filtered.length === 0}
        emptyTitle="Nenhum curso encontrado nesta aba"
        emptyDescription="Matricule-se em novos cursos no catálogo público ou altere o filtro selecionado."
        emptyAction={<Button variant="primary" label="Ir para o Catálogo" href="/catalogo" />}
        onRetry={() => void loadCourses()}
      >
        <Grid columns={{ minWidth: 280 }} gap={4}>
          {filtered.map((item) => (
            <CourseCard
              key={item.enrollment.id}
              course={item.course}
              progress={item.progress}
              actionLabel={
                item.progress.isCompleted
                  ? 'Revisar Curso'
                  : item.progress.completedLessons > 0
                    ? 'Continuar Aula'
                    : 'Iniciar Curso'
              }
              actionHref={
                item.progress.nextLessonId
                  ? `/aluno/cursos/${item.course.id}/aulas/${item.progress.nextLessonId}`
                  : `/cursos/${item.course.slug}`
              }
            />
          ))}
        </Grid>
      </DataStateWrapper>
    </VStack>
  );
}

export function ContinueWatchingPage() {
  const { currentUser, demoVersion } = useAuth();
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadActive = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.enrollments.listStudentEnrollments(currentUser.id);
      setEnrollments(list.filter((e) => !e.progress.isCompleted));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar fila de estudos.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadActive();
  }, [loadActive, demoVersion]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Continuar Assistindo"
        subtitle="Retome exatamente a próxima aula pendente de cada curso ativo."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={enrollments.length === 0}
        emptyTitle="Nenhuma aula pendente no momento"
        emptyDescription="Você concluiu todos os cursos matriculados ou ainda não iniciou uma matrícula."
        emptyAction={<Button variant="primary" label="Explorar Catálogo" href="/catalogo" />}
        onRetry={() => void loadActive()}
      >
        <VStack gap={3}>
          {enrollments.map((item) => (
            <Card key={item.enrollment.id} padding={4}>
              <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
                <VStack gap={2} maxWidth={680} width="100%">
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Badge label={item.course.categoryName} variant="purple" />
                    <Text size="xsm" color="secondary">
                      Último acesso: {formatDatePtBr(item.enrollment.lastAccessedAt)}
                    </Text>
                  </HStack>
                  <Heading level={3}>{item.course.title}</Heading>
                  <ProgressBar
                    label="Progresso"
                    isLabelHidden
                    value={item.progress.percentage}
                    hasValueLabel
                  />
                </VStack>
                <Button
                  variant="primary"
                  label="Retomar Próxima Aula"
                  href={
                    item.progress.nextLessonId
                      ? `/aluno/cursos/${item.course.id}/aulas/${item.progress.nextLessonId}`
                      : `/cursos/${item.course.slug}`
                  }
                />
              </HStack>
            </Card>
          ))}
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function CompletedCoursesPage() {
  const { currentUser, demoVersion } = useAuth();
  const [completed, setCompleted] = useState<EnrollmentWithCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCompleted = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.enrollments.listStudentEnrollments(currentUser.id);
      setCompleted(list.filter((e) => e.progress.isCompleted));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar cursos concluídos.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadCompleted();
  }, [loadCompleted, demoVersion]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Cursos Concluídos"
        subtitle="Histórico de cursos finalizados com 100% de progresso simulado."
        actions={<Button variant="secondary" label="Ver Meus Badges" href="/aluno/badges" />}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={completed.length === 0}
        emptyTitle="Nenhum curso concluído ainda"
        emptyDescription="Conclua todas as aulas de um curso ativo para vê-lo listado aqui."
        emptyAction={<Button variant="primary" label="Ir para Meus Cursos" href="/aluno/cursos" />}
        onRetry={() => void loadCompleted()}
      >
        <Grid columns={{ minWidth: 280 }} gap={4}>
          {completed.map((item) => (
            <CourseCard
              key={item.enrollment.id}
              course={item.course}
              progress={item.progress}
              actionLabel="Revisar Conteúdo"
              actionHref={
                item.progress.nextLessonId
                  ? `/aluno/cursos/${item.course.id}/aulas/${item.progress.nextLessonId}`
                  : `/cursos/${item.course.slug}`
              }
            />
          ))}
        </Grid>
      </DataStateWrapper>
    </VStack>
  );
}
