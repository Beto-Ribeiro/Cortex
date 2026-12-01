import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { StatMetricCard } from '@/components/common/StatMetricCard';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BadgeCard } from '@/features/badges/components/BadgeCard';
import { CourseCard } from '@/features/courses/components/CourseCard';
import { services } from '@/services/service-registry';
import type {
  EnrollmentWithCourse,
  StudentBadgeStatus,
  StudentOverallProgress,
} from '@/types/dto.types';

export function StudentDashboardPage() {
  const { currentUser } = useAuth();
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([]);
  const [overall, setOverall] = useState<StudentOverallProgress | null>(null);
  const [badges, setBadges] = useState<StudentBadgeStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const [enrList, summary, badgeList] = await Promise.all([
        services.enrollments.listStudentEnrollments(currentUser.id),
        services.progress.getStudentOverallProgress(currentUser.id),
        services.badges.listStudentBadges(currentUser.id),
      ]);
      setEnrollments(enrList);
      setOverall(summary);
      setBadges(badgeList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar painel do aluno.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const continueCourse = enrollments.find((item) => !item.progress.isCompleted) ?? enrollments[0];
  const unlockedBadges = badges.filter((b) => b.isUnlocked);

  return (
    <VStack gap={5}>
      <PageHeader
        title={`Olá, ${currentUser?.name ?? 'Aluno'}`}
        subtitle="Acompanhe seus cursos em andamento, retome sua última aula e visualize suas conquistas."
        actions={<Button variant="primary" label="Explorar Catálogo" href="/catalogo" />}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={false}
        onRetry={() => void loadDashboard()}
      >
        <VStack gap={5}>
          {overall && (
            <Grid columns={{ minWidth: 190 }} gap={4}>
              <StatMetricCard
                label="Cursos Matriculados"
                value={overall.activeCoursesCount}
                helperText={`${overall.completedCoursesCount} concluído(s)`}
                badgeLabel="Ativos"
                badgeVariant="info"
              />
              <StatMetricCard
                label="Aulas Concluídas"
                value={overall.totalLessonsCompleted}
                helperText={`${overall.estimatedHoursStudied}h estudadas`}
                badgeLabel="Progresso"
                badgeVariant="success"
              />
              <StatMetricCard
                label="Média de Progresso"
                value={`${overall.averageProgressPercent}%`}
                helperText="Considerando matrículas ativas"
              />
              <StatMetricCard
                label="Badges Conquistados"
                value={`${overall.unlockedBadgesCount}/${overall.totalBadgesCount}`}
                helperText="Conquistas desbloqueadas"
                badgeLabel="Gamificação"
                badgeVariant="warning"
              />
            </Grid>
          )}

          {continueCourse ? (
            <Card padding={4}>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <Badge label="Continuar Assistindo" variant="info" />
                  <Text size="sm" color="secondary">
                    {continueCourse.progress.completedLessons} de{' '}
                    {continueCourse.progress.totalLessons} aulas concluídas
                  </Text>
                </HStack>
                <Heading level={2}>{continueCourse.course.title}</Heading>
                <Text size="sm" color="secondary">
                  {continueCourse.course.subtitle}
                </Text>
                <ProgressBar
                  label="Progresso do curso"
                  isLabelHidden
                  value={continueCourse.progress.percentage}
                  hasValueLabel
                />
                <HStack gap={2} wrap="wrap">
                  <Button
                    variant="primary"
                    label="Retomar Aula Agora"
                    href={
                      continueCourse.progress.nextLessonId ??
                      continueCourse.enrollment.lastAccessedLessonId
                        ? `/aluno/cursos/${continueCourse.course.id}/aulas/${
                            continueCourse.progress.nextLessonId ??
                            continueCourse.enrollment.lastAccessedLessonId
                          }`
                        : `/cursos/${continueCourse.course.slug}`
                    }
                  />
                  <Button variant="secondary" label="Ver Meus Cursos" href="/aluno/cursos" />
                </HStack>
              </VStack>
            </Card>
          ) : (
            <Card padding={5}>
              <VStack gap={3}>
                <Heading level={2}>Você ainda não iniciou nenhum curso</Heading>
                <Text color="secondary">
                  Escolha um curso no catálogo público para matricular-se gratuitamente e começar a
                  registrar seu progresso e conquistar badges.
                </Text>
                <HStack>
                  <Button variant="primary" label="Explorar Catálogo" href="/catalogo" />
                </HStack>
              </VStack>
            </Card>
          )}

          {enrollments.length > 0 && (
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center">
                <Heading level={2}>Meus Cursos Recentes</Heading>
                <Button variant="ghost" label="Ver todos" href="/aluno/cursos" />
              </HStack>
              <Grid columns={{ minWidth: 280 }} gap={4}>
                {enrollments.slice(0, 3).map((item) => (
                  <CourseCard
                    key={item.enrollment.id}
                    course={item.course}
                    progress={item.progress}
                    actionLabel={item.progress.isCompleted ? 'Revisar' : 'Continuar'}
                    actionHref={
                      item.progress.nextLessonId
                        ? `/aluno/cursos/${item.course.id}/aulas/${item.progress.nextLessonId}`
                        : `/cursos/${item.course.slug}`
                    }
                  />
                ))}
              </Grid>
            </VStack>
          )}

          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center">
              <Heading level={2}>Conquistas Recentes</Heading>
              <Button variant="ghost" label="Ver todos os badges" href="/aluno/badges" />
            </HStack>
            {unlockedBadges.length === 0 ? (
              <Text color="secondary" size="sm">
                Conclua sua primeira aula ou finalize um curso para liberar seu primeiro badge.
              </Text>
            ) : (
              <Grid columns={{ minWidth: 250 }} gap={4}>
                {unlockedBadges.slice(0, 3).map((b) => (
                  <BadgeCard key={b.badge.id} item={b} />
                ))}
              </Grid>
            )}
          </VStack>
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}
