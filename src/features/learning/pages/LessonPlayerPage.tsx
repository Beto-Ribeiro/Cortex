import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Badge as AstryxBadge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid, GridSpan } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { Markdown } from '@astryxdesign/core/Markdown';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { Text } from '@astryxdesign/core/Text';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { formatFileSize, lessonTypeLabelMap } from '@/lib/formatters';
import { services } from '@/services/service-registry';
import type { Badge, Lesson } from '@/types/domain.types';
import type { CourseDetail, CourseProgressSummary } from '@/types/dto.types';

type ResolvedVideoSource =
  | { kind: 'iframe'; embedUrl: string }
  | { kind: 'video'; src: string }
  | { kind: 'empty' };

function resolveVideoSource(rawUrl?: string): ResolvedVideoSource {
  const url = (rawUrl ?? '').trim();
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return { kind: 'empty' };
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return { kind: 'iframe', embedUrl: url };
      }
      const v = parsed.searchParams.get('v');
      if (v) {
        return { kind: 'iframe', embedUrl: `https://www.youtube.com/embed/${v}` };
      }
    }

    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id) {
        return { kind: 'iframe', embedUrl: `https://www.youtube.com/embed/${id}` };
      }
    }

    if (host.includes('vimeo.com')) {
      if (host.includes('player.vimeo.com')) {
        return { kind: 'iframe', embedUrl: url };
      }
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d+$/.test(id)) {
        return { kind: 'iframe', embedUrl: `https://player.vimeo.com/video/${id}` };
      }
    }

    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(parsed.pathname) || host.includes('supabase.co')) {
      return { kind: 'video', src: url };
    }

    return { kind: 'iframe', embedUrl: url };
  } catch {
    return { kind: 'empty' };
  }
}

export function LessonPlayerPage() {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [progress, setProgress] = useState<CourseProgressSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isToggling, setIsToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockedBadgesModal, setUnlockedBadgesModal] = useState<Badge[]>([]);

  const loadPlayer = useCallback(async () => {
    if (!courseId || !currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const [detail, prog] = await Promise.all([
        services.courses.getCourseById(courseId),
        services.progress.getCourseProgress(currentUser.id, courseId),
      ]);
      setCourse(detail);
      setProgress(prog);
      if (lessonId) {
        await services.progress.recordLastAccessedLesson(currentUser.id, courseId, lessonId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar aula.');
    } finally {
      setIsLoading(false);
    }
  }, [courseId, lessonId, currentUser]);

  useEffect(() => {
    void loadPlayer();
  }, [loadPlayer]);

  const orderedLessons = useMemo<Lesson[]>(() => {
    if (!course) return [];
    return course.modules.flatMap((mod) => mod.lessons);
  }, [course]);

  const currentIndex = orderedLessons.findIndex((l) => l.id === lessonId);
  const currentLesson = currentIndex >= 0 ? orderedLessons[currentIndex] : orderedLessons[0];
  const previousLesson = currentIndex > 0 ? orderedLessons[currentIndex - 1] : undefined;
  const nextLesson =
    currentIndex >= 0 && currentIndex < orderedLessons.length - 1
      ? orderedLessons[currentIndex + 1]
      : undefined;

  const isLessonCompleted = Boolean(
    currentLesson && progress?.completedLessonIds.includes(currentLesson.id),
  );

  async function handleToggleComplete() {
    if (!currentUser || !course || !currentLesson || isToggling) return;
    setIsToggling(true);
    try {
      const result = await services.progress.toggleLessonCompletion(
        currentUser.id,
        course.id,
        currentLesson.id,
        !isLessonCompleted,
      );
      setProgress(result.progress);

      if (!isLessonCompleted) {
        showToast({
          body: `Aula concluída! Progresso atual: ${result.progress.percentage}%.`,
          type: 'info',
        });
      } else {
        showToast({
          body: 'Aula marcada como pendente.',
          type: 'info',
        });
      }

      if (result.newlyUnlockedBadges.length > 0) {
        setUnlockedBadgesModal(result.newlyUnlockedBadges);
      }
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao atualizar progresso.',
        type: 'error',
      });
    } finally {
      setIsToggling(false);
    }
  }

  async function handleDownloadMaterial(materialId: string) {
    try {
      const res = await services.files.getMaterialDownloadUrl(materialId);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao baixar material.',
        type: 'error',
      });
    }
  }

  const videoSource = resolveVideoSource(currentLesson?.videoUrl);

  return (
    <VStack gap={4}>
      <PageHeader
        title={currentLesson?.title ?? course?.title ?? 'Visualizador da Aula'}
        subtitle={course ? `${course.title} • ${currentLesson?.summary ?? ''}` : undefined}
        breadcrumbs={[
          { label: 'Meus Cursos', href: '/aluno/cursos' },
          { label: course?.title ?? 'Curso', href: course ? `/cursos/${course.slug}` : undefined },
          { label: currentLesson?.title ?? 'Aula' },
        ]}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!course || !currentLesson}
        emptyTitle="Aula não encontrada"
        emptyDescription="Esta aula pode ter sido removida ou o curso ainda não possui aulas cadastradas."
        emptyAction={<Button variant="primary" label="Voltar aos Meus Cursos" href="/aluno/cursos" />}
        onRetry={() => void loadPlayer()}
      >
        {course && currentLesson && progress && (
          <Grid columns={{ minWidth: 280 }} gap={4}>
            {/* Area Principal da Aula */}
            <GridSpan columns={2}>
              <VStack gap={4}>
                <Card padding={4}>
                  <VStack gap={4}>
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <HStack gap={2} vAlign="center">
                        <AstryxBadge
                          label={lessonTypeLabelMap[currentLesson.contentType]}
                          variant="purple"
                        />
                        <AstryxBadge
                          label={`${currentLesson.durationMinutes} min`}
                          variant="neutral"
                        />
                        {isLessonCompleted && (
                          <AstryxBadge label="Concluída" variant="success" />
                        )}
                      </HStack>

                      <Button
                        variant={isLessonCompleted ? 'secondary' : 'primary'}
                        label={
                          isLessonCompleted
                            ? 'Concluída (desmarcar)'
                            : 'Marcar aula como concluída'
                        }
                        isLoading={isToggling}
                        isDisabled={isToggling}
                        onClick={() => void handleToggleComplete()}
                      />
                    </HStack>

                    {/* Conteudo indisponivel */}
                    {currentLesson.isUnavailable ? (
                      <EmptyState
                        icon={<Icon icon="warning" size="lg" color="warning" />}
                        title="Conteúdo temporariamente indisponível"
                        description={
                          currentLesson.unavailableReason ??
                          'Esta aula encontra-se em atualização pelo professor. Você pode avançar para as próximas aulas normalmente.'
                        }
                        actions={
                          nextLesson ? (
                            <Button
                              variant="primary"
                              label="Ir para Próxima Aula"
                              onClick={() =>
                                navigate(`/aluno/cursos/${course.id}/aulas/${nextLesson.id}`)
                              }
                            />
                          ) : undefined
                        }
                      />
                    ) : (
                      <VStack gap={4}>
                        {/* Bloco de Video Real */}
                        {(currentLesson.contentType === 'video' ||
                          currentLesson.contentType === 'mixed') && (
                          <AspectRatio ratio={16 / 9}>
                            {videoSource.kind === 'iframe' ? (
                              <iframe
                                src={videoSource.embedUrl}
                                title={currentLesson.title}
                                width="100%"
                                height="100%"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            ) : videoSource.kind === 'video' ? (
                              <video
                                src={videoSource.src}
                                controls
                                preload="metadata"
                                width="100%"
                                height="100%"
                              />
                            ) : (
                              <Section variant="muted" padding={5} height="100%" width="100%">
                                <VStack gap={2} hAlign="center" vAlign="center" height="100%">
                                  <Icon icon="info" size="lg" color="secondary" />
                                  <Heading level={3}>Vídeo ainda não vinculado</Heading>
                                  <Text size="sm" color="secondary">
                                    O professor ainda não informou a URL de transmissão desta aula.
                                  </Text>
                                </VStack>
                              </Section>
                            )}
                          </AspectRatio>
                        )}

                        {/* Bloco de Texto / Markdown */}
                        {currentLesson.textContent && (
                          <Section variant="transparent" padding={2}>
                            <Markdown>{currentLesson.textContent}</Markdown>
                          </Section>
                        )}

                        {/* Bloco de Materiais / Arquivo */}
                        {(currentLesson.contentType === 'file' ||
                          currentLesson.materials.length > 0) && (
                          <VStack gap={2}>
                            <Heading level={3}>Materiais desta Aula</Heading>
                            {currentLesson.materials.length === 0 ? (
                              <Text size="sm" color="secondary">
                                Nenhum arquivo anexado a esta aula até o momento.
                              </Text>
                            ) : (
                              <List>
                                {currentLesson.materials.map((mat) => (
                                  <ListItem
                                    key={mat.id}
                                    label={mat.title}
                                    description={`${mat.filename} • ${formatFileSize(mat.sizeBytes)}`}
                                    endContent={
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        label="Baixar Material"
                                        onClick={() => void handleDownloadMaterial(mat.id)}
                                      />
                                    }
                                  />
                                ))}
                              </List>
                            )}
                          </VStack>
                        )}
                      </VStack>
                    )}

                    {/* Navegacao entre aulas */}
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <Button
                        variant="secondary"
                        label="Aula Anterior"
                        isDisabled={!previousLesson}
                        onClick={() => {
                          if (previousLesson) {
                            navigate(`/aluno/cursos/${course.id}/aulas/${previousLesson.id}`);
                          }
                        }}
                      />
                      <Button
                        variant="primary"
                        label="Próxima Aula"
                        isDisabled={!nextLesson}
                        onClick={() => {
                          if (nextLesson) {
                            navigate(`/aluno/cursos/${course.id}/aulas/${nextLesson.id}`);
                          }
                        }}
                      />
                    </HStack>
                  </VStack>
                </Card>
              </VStack>
            </GridSpan>

            {/* Barra Lateral de Progresso e Modulos */}
            <VStack gap={4}>
              <Card padding={4}>
                <VStack gap={3}>
                  <Heading level={3}>Seu Progresso no Curso</Heading>
                  <ProgressBar
                    label="Progresso"
                    isLabelHidden
                    value={progress.percentage}
                    hasValueLabel
                    variant={progress.isCompleted ? 'success' : 'accent'}
                  />
                  <Text size="sm" color="secondary">
                    {progress.completedLessons} de {progress.totalLessons} aula(s) concluída(s)
                  </Text>
                </VStack>
              </Card>

              <Card padding={4}>
                <VStack gap={3}>
                  <Heading level={3}>Módulos e Aulas</Heading>
                  {course.modules.map((mod) => (
                    <VStack key={mod.id} gap={1}>
                      <Text weight="semibold" size="sm">
                        {mod.title}
                      </Text>
                      <List density="compact">
                        {mod.lessons.map((les) => {
                          const done = progress.completedLessonIds.includes(les.id);
                          const isCurrent = les.id === currentLesson.id;
                          return (
                            <ListItem
                              key={les.id}
                              label={les.title}
                              description={`${lessonTypeLabelMap[les.contentType]} • ${les.durationMinutes}m`}
                              isSelected={isCurrent}
                              startContent={
                                <Icon
                                  icon={done ? 'success' : les.isUnavailable ? 'warning' : 'info'}
                                  color={
                                    done ? 'success' : les.isUnavailable ? 'warning' : 'secondary'
                                  }
                                />
                              }
                              onClick={() =>
                                navigate(`/aluno/cursos/${course.id}/aulas/${les.id}`)
                              }
                            />
                          );
                        })}
                      </List>
                    </VStack>
                  ))}
                </VStack>
              </Card>
            </VStack>
          </Grid>
        )}
      </DataStateWrapper>

      {/* Dialogo de Badge Desbloqueado */}
      <Dialog
        isOpen={unlockedBadgesModal.length > 0}
        onOpenChange={(open) => {
          if (!open) setUnlockedBadgesModal([]);
        }}
        width={440}
      >
        <DialogHeader
          title="Nova Conquista Desbloqueada!"
          subtitle="Parabéns pelo avanço na sua jornada de aprendizado."
          onOpenChange={() => setUnlockedBadgesModal([])}
        />
        <VStack gap={3} paddingBlockStart={3}>
          {unlockedBadgesModal.map((badge) => (
            <Banner
              key={badge.id}
              status="success"
              title={badge.title}
              description={badge.description}
            />
          ))}
          <HStack hAlign="end" gap={2}>
            <Button
              variant="secondary"
              label="Ver Todos os Badges"
              href="/aluno/badges"
              onClick={() => setUnlockedBadgesModal([])}
            />
            <Button
              variant="primary"
              label="Continuar Estudando"
              onClick={() => setUnlockedBadgesModal([])}
            />
          </HStack>
        </VStack>
      </Dialog>
    </VStack>
  );
}
