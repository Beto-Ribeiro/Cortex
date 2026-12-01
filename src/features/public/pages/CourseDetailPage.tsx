import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CurriculumAccordion } from '@/features/courses/components/CurriculumAccordion';
import { courseLevelLabelMap, courseStatusLabelMap } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { Enrollment } from '@/types/domain.types';
import type { CourseDetail, CourseProgressSummary } from '@/types/dto.types';

export function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { currentUser, platformSettings } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [progress, setProgress] = useState<CourseProgressSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!slug) return;
    setIsLoading(true);
    setError(null);
    try {
      const detail = await services.courses.getCourseBySlug(
        slug,
        currentUser?.role,
        currentUser?.id,
      );
      setCourse(detail);

      if (detail && currentUser?.role === 'student') {
        const enr = await services.enrollments.getEnrollment(currentUser.id, detail.id);
        setEnrollment(enr);
        if (enr) {
          const prog = await services.progress.getCourseProgress(currentUser.id, detail.id);
          setProgress(prog);
        } else {
          setProgress(null);
        }
      } else {
        setEnrollment(null);
        setProgress(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar detalhes do curso.');
    } finally {
      setIsLoading(false);
    }
  }, [slug, currentUser?.id, currentUser?.role]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  async function handleEnroll() {
    if (!course) return;
    if (!currentUser) {
      navigate(`/login?redirect=${encodeURIComponent(`/cursos/${course.slug}`)}`);
      return;
    }
    if (currentUser.role !== 'student') {
      showToast({
        body: 'Matrículas em cursos são destinadas a contas com perfil de Aluno.',
        type: 'info',
      });
      return;
    }

    setIsEnrolling(true);
    try {
      await services.enrollments.enrollStudent(currentUser.id, course.id);
      showToast({
        body: `Matrícula confirmada em "${course.title}"!`,
        type: 'info',
      });
      const firstLessonId = course.modules[0]?.lessons[0]?.id;
      if (firstLessonId) {
        navigate(`/aluno/cursos/${course.id}/aulas/${firstLessonId}`);
      } else {
        await loadCourse();
      }
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao matricular-se.',
        type: 'error',
      });
    } finally {
      setIsEnrolling(false);
    }
  }

  const firstLessonId =
    progress?.nextLessonId ??
    enrollment?.lastAccessedLessonId ??
    course?.modules[0]?.lessons[0]?.id;

  const isEnrollmentOpen = platformSettings?.openEnrollments ?? true;

  return (
    <VStack gap={5}>
      <PageHeader
        title={course?.title ?? 'Detalhes do Curso'}
        subtitle={course?.subtitle}
        breadcrumbs={[
          { label: 'Início', href: '/' },
          { label: 'Catálogo', href: '/catalogo' },
          { label: course?.title ?? 'Curso' },
        ]}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!course}
        emptyTitle="Curso não encontrado ou indisponível"
        emptyDescription="Este curso pode estar em rascunho, arquivado ou não existe."
        emptyAction={<Button variant="primary" label="Voltar ao Catálogo" href="/catalogo" />}
        onRetry={() => void loadCourse()}
      >
        {course && (
          <Grid columns={{ minWidth: 280 }} gap={5}>
            <GridSpan columns={2}>
              <VStack gap={5}>
                {course.status !== 'published' && (
                  <Banner
                    status="warning"
                    title={`Visualização em status: ${courseStatusLabelMap[course.status]}`}
                    description="Este curso não está visível no catálogo público para visitantes."
                  />
                )}

                <Card padding={4}>
                  <VStack gap={3}>
                    <Heading level={2}>Sobre o Curso</Heading>
                    <Text>{course.description}</Text>

                    {course.objectives.length > 0 && (
                      <>
                        <Heading level={3}>O que você vai aprender</Heading>
                        <List>
                          {course.objectives.map((obj, idx) => (
                            <ListItem
                              key={idx}
                              label={obj}
                              startContent={<Icon icon="check" color="success" />}
                            />
                          ))}
                        </List>
                      </>
                    )}

                    {course.requirements.length > 0 && (
                      <>
                        <Heading level={3}>Pré-requisitos</Heading>
                        <List>
                          {course.requirements.map((req, idx) => (
                            <ListItem
                              key={idx}
                              label={req}
                              startContent={<Icon icon="info" color="secondary" />}
                            />
                          ))}
                        </List>
                      </>
                    )}
                  </VStack>
                </Card>

                <Card padding={4}>
                  <VStack gap={3}>
                    <HStack hAlign="between" vAlign="center">
                      <Heading level={2}>Conteúdo Programático</Heading>
                      <Text size="sm" color="secondary">
                        {course.modulesCount} módulo(s) • {course.lessonsCount} aula(s)
                      </Text>
                    </HStack>
                    <CurriculumAccordion
                      modules={course.modules}
                      completedLessonIds={progress?.completedLessonIds ?? []}
                      canAccessAllLessons={Boolean(enrollment)}
                      onSelectLesson={
                        enrollment
                          ? (lessonId) =>
                              navigate(`/aluno/cursos/${course.id}/aulas/${lessonId}`)
                          : undefined
                      }
                    />
                  </VStack>
                </Card>

                <Card padding={4}>
                  <VStack gap={3}>
                    <Heading level={2}>Sobre o Professor</Heading>
                    <HStack gap={3} vAlign="center">
                      <Avatar name={course.teacher.name} size="lg" />
                      <VStack gap={1}>
                        <Link
                          href={`/professores/${course.teacher.id}`}
                          weight="semibold"
                          size="lg"
                        >
                          {course.teacher.name}
                        </Link>
                        {course.teacher.title && (
                          <Text size="sm" color="secondary">
                            {course.teacher.title}
                          </Text>
                        )}
                      </VStack>
                    </HStack>
                    {course.teacher.bio && <Text size="sm">{course.teacher.bio}</Text>}
                  </VStack>
                </Card>
              </VStack>
            </GridSpan>

            {/* Painel lateral de matricula */}
            <VStack gap={4}>
              <Card padding={4}>
                <VStack gap={4}>
                  <HStack gap={2} wrap="wrap">
                    <Badge label={course.categoryName} variant="purple" />
                    <Badge label={courseLevelLabelMap[course.level]} variant="neutral" />
                  </HStack>

                  <MetadataList>
                    <MetadataListItem label="Carga horária">
                      {course.estimatedHours} horas
                    </MetadataListItem>
                    <MetadataListItem label="Módulos">{course.modulesCount}</MetadataListItem>
                    <MetadataListItem label="Aulas">{course.lessonsCount}</MetadataListItem>
                    <MetadataListItem label="Alunos matriculados">
                      {course.enrolledStudentsCount}
                    </MetadataListItem>
                  </MetadataList>

                  {enrollment && progress && (
                    <VStack gap={2}>
                      <ProgressBar
                        label="Seu progresso atual"
                        value={progress.percentage}
                        hasValueLabel
                        variant={progress.isCompleted ? 'success' : 'accent'}
                      />
                      <Text size="xsm" color="secondary">
                        {progress.completedLessons} de {progress.totalLessons} aulas concluídas
                      </Text>
                    </VStack>
                  )}

                  {enrollment ? (
                    <Button
                      variant="primary"
                      size="lg"
                      width="100%"
                      label={
                        progress?.isCompleted
                          ? 'Revisar Aulas do Curso'
                          : progress && progress.completedLessons > 0
                            ? 'Continuar Curso'
                            : 'Iniciar Curso'
                      }
                      href={
                        firstLessonId
                          ? `/aluno/cursos/${course.id}/aulas/${firstLessonId}`
                          : '/aluno/cursos'
                      }
                    />
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      width="100%"
                      label={
                        !isEnrollmentOpen
                          ? 'Matrículas Fechadas'
                          : currentUser
                            ? 'Matricular-se Gratuitamente'
                            : 'Entrar para Matricular-se'
                      }
                      isLoading={isEnrolling}
                      isDisabled={
                        isEnrolling || course.status !== 'published' || !isEnrollmentOpen
                      }
                      onClick={() => void handleEnroll()}
                    />
                  )}

                  {course.badge && (
                    <Banner
                      status="success"
                      title={`Conquista vinculada: ${course.badge.title}`}
                      description={course.badge.description}
                    />
                  )}
                </VStack>
              </Card>
            </VStack>
          </Grid>
        )}
      </DataStateWrapper>
    </VStack>
  );
}
