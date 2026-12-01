import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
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
import { List, ListItem } from '@astryxdesign/core/List';
import { Markdown } from '@astryxdesign/core/Markdown';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { ConfirmActionDialog } from '@/components/common/ConfirmActionDialog';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { useAuth } from '@/features/auth/context/AuthContext';
import { CurriculumAccordion } from '@/features/courses/components/CurriculumAccordion';
import { MaterialFileUploader } from '@/features/teacher/components/MaterialFileUploader';
import {
  courseLevelLabelMap,
  courseStatusLabelMap,
  lessonTypeLabelMap,
} from '@/lib/formatters';
import {
  slugify,
  validateMinLength,
  validatePositiveNumber,
  validateRequired,
} from '@/lib/validators';
import { services } from '@/services/service-registry';
import type {
  Badge as BadgeEntity,
  CourseLevel,
  CourseMaterial,
  CourseModule,
  CourseStatus,
  Lesson,
  LessonContentType,
} from '@/types/domain.types';
import type { CategoryListItem, CourseDetail } from '@/types/dto.types';

export function TeacherCourseFormPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const isEditing = Boolean(courseId);
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();

  const [categories, setCategories] = useState<CategoryListItem[]>([]);
  const [badges, setBadges] = useState<BadgeEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [estimatedHours, setEstimatedHours] = useState(8);
  const [thumbnailAccent, setThumbnailAccent] = useState('purple');
  const [objectivesText, setObjectivesText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [badgeId, setBadgeId] = useState('');
  const [currentStatus, setCurrentStatus] = useState<CourseStatus>('draft');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadForm = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [cats, badgeList, existingCourse] = await Promise.all([
        services.courses.listCategories(),
        services.badges.listAllBadges(),
        courseId ? services.courses.getCourseById(courseId) : Promise.resolve(null),
      ]);
      setCategories(cats);
      setBadges(badgeList);

      if (existingCourse) {
        setTitle(existingCourse.title);
        setSlug(existingCourse.slug);
        setSubtitle(existingCourse.subtitle);
        setDescription(existingCourse.description);
        setCategoryId(existingCourse.categoryId);
        setLevel(existingCourse.level);
        setEstimatedHours(existingCourse.estimatedHours);
        setThumbnailAccent(existingCourse.thumbnailAccent);
        setObjectivesText(existingCourse.objectives.join('\n'));
        setRequirementsText(existingCourse.requirements.join('\n'));
        setBadgeId(existingCourse.badgeId ?? '');
        setCurrentStatus(existingCourse.status);
      } else if (cats[0]) {
        setCategoryId((prev) => prev || cats[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao carregar formulário do curso.');
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadForm();
  }, [loadForm]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!currentUser || isSubmitting) return;

    const nextErrors: Record<string, string> = {};
    const titleErr = validateMinLength(title, 5, 'Título');
    if (titleErr) nextErrors.title = titleErr;
    const subErr = validateRequired(subtitle, 'Subtítulo');
    if (subErr) nextErrors.subtitle = subErr;
    const descErr = validateMinLength(description, 20, 'Descrição completa');
    if (descErr) nextErrors.description = descErr;
    if (!categoryId) nextErrors.categoryId = 'Selecione uma categoria.';
    const hoursErr = validatePositiveNumber(estimatedHours, 'Carga horária');
    if (hoursErr) nextErrors.estimatedHours = hoursErr;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      title,
      slug: slug || slugify(title),
      subtitle,
      description,
      categoryId,
      level,
      estimatedHours,
      thumbnailAccent,
      objectives: objectivesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      requirements: requirementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      badgeId: badgeId || undefined,
    };

    setIsSubmitting(true);
    try {
      if (isEditing && courseId) {
        await services.courses.updateCourse(courseId, payload);
        showToast({ body: 'Curso salvo com sucesso.', type: 'info' });
        navigate(`/professor/cursos/${courseId}/estrutura`);
      } else {
        const created = await services.courses.createCourse(currentUser.id, payload);
        showToast({
          body: 'Curso criado em rascunho! Agora adicione módulos e aulas.',
          type: 'info',
        });
        navigate(`/professor/cursos/${created.id}/estrutura`);
      }
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao salvar curso.',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusChange(nextStatus: CourseStatus) {
    if (!courseId) return;
    try {
      const updated = await services.courses.updateCourseStatus(courseId, nextStatus);
      setCurrentStatus(updated.status);
      showToast({
        body: `Status atualizado para ${courseStatusLabelMap[updated.status]}.`,
        type: 'info',
      });
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Não foi possível alterar status.',
        type: 'error',
      });
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title={isEditing ? 'Editar Curso' : 'Criar Novo Curso'}
        subtitle="Preencha os metadados do curso. Você poderá estruturar módulos e aulas em seguida."
        breadcrumbs={[
          { label: 'Meus Cursos', href: '/professor/cursos' },
          { label: isEditing ? 'Editar Curso' : 'Novo Curso' },
        ]}
        actions={
          isEditing && courseId ? (
            <HStack gap={2} wrap="wrap">
              <Button
                variant="secondary"
                label="Módulos & Aulas"
                href={`/professor/cursos/${courseId}/estrutura`}
              />
              <Button
                variant="ghost"
                label="Preview"
                href={`/professor/cursos/${courseId}/preview`}
              />
            </HStack>
          ) : undefined
        }
      />

      <DataStateWrapper isLoading={isLoading} error={loadError} onRetry={() => void loadForm()}>
        <VStack gap={4} maxWidth={820}>
          {isEditing && (
            <Card padding={4}>
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
                <HStack gap={2} vAlign="center">
                  <Text weight="medium">Status atual:</Text>
                  <Badge
                    label={courseStatusLabelMap[currentStatus]}
                    variant={
                      currentStatus === 'published'
                        ? 'success'
                        : currentStatus === 'draft'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                </HStack>
                <HStack gap={2} wrap="wrap">
                  {currentStatus !== 'published' && (
                    <Button
                      size="sm"
                      variant="primary"
                      label="Publicar Curso"
                      onClick={() => void handleStatusChange('published')}
                    />
                  )}
                  {currentStatus !== 'draft' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      label="Mover para Rascunho"
                      onClick={() => void handleStatusChange('draft')}
                    />
                  )}
                  {currentStatus !== 'archived' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      label="Arquivar"
                      onClick={() => void handleStatusChange('archived')}
                    />
                  )}
                </HStack>
              </HStack>
            </Card>
          )}

          <Card padding={5}>
            <form onSubmit={(e) => void handleSubmit(e)} noValidate>
              <FormLayout>
                <TextInput
                  label="Título do curso"
                  isRequired
                  value={title}
                  onChange={(val) => {
                    setTitle(val);
                    if (!isEditing) setSlug(slugify(val));
                  }}
                  placeholder="Ex.: Engenharia de Interfaces com Astryx"
                  status={errors.title ? { type: 'error', message: errors.title } : undefined}
                />
                <TextInput
                  label="Slug amigável (URL)"
                  value={slug}
                  onChange={setSlug}
                  placeholder="engenharia-interfaces-astryx"
                />
                <TextInput
                  label="Subtítulo"
                  isRequired
                  value={subtitle}
                  onChange={setSubtitle}
                  placeholder="Resumo curto apresentado nos cards do catálogo"
                  status={errors.subtitle ? { type: 'error', message: errors.subtitle } : undefined}
                />
                <TextArea
                  label="Descrição completa"
                  isRequired
                  rows={4}
                  value={description}
                  onChange={setDescription}
                  placeholder="Detalhe a proposta pedagógica, público-alvo e metodologia..."
                  status={
                    errors.description ? { type: 'error', message: errors.description } : undefined
                  }
                />
                <Grid columns={{ minWidth: 200 }} gap={3}>
                  <Selector
                    label="Categoria"
                    isRequired
                    value={categoryId}
                    onChange={(val) => setCategoryId(val ?? '')}
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                    status={
                      errors.categoryId ? { type: 'error', message: errors.categoryId } : undefined
                    }
                  />
                  <Selector
                    label="Nível"
                    value={level}
                    onChange={(val) => setLevel((val as CourseLevel) ?? 'beginner')}
                    options={[
                      { value: 'beginner', label: 'Iniciante' },
                      { value: 'intermediate', label: 'Intermediário' },
                      { value: 'advanced', label: 'Avançado' },
                    ]}
                  />
                  <NumberInput
                    label="Carga horária (horas)"
                    isRequired
                    min={1}
                    max={200}
                    isIntegerOnly
                    value={estimatedHours}
                    onChange={setEstimatedHours}
                    status={
                      errors.estimatedHours
                        ? { type: 'error', message: errors.estimatedHours }
                        : undefined
                    }
                  />
                </Grid>
                <Grid columns={{ minWidth: 200 }} gap={3}>
                  <Selector
                    label="Destaque visual do card"
                    value={thumbnailAccent}
                    onChange={(val) => setThumbnailAccent(val ?? 'purple')}
                    options={[
                      { value: 'purple', label: 'Roxo (Gothic)' },
                      { value: 'teal', label: 'Verde-azulado' },
                      { value: 'blue', label: 'Azul' },
                      { value: 'cyan', label: 'Ciano' },
                      { value: 'orange', label: 'Âmbar' },
                    ]}
                  />
                  <Selector
                    label="Badge vinculado (opcional)"
                    hasClear
                    value={badgeId || null}
                    onChange={(val) => setBadgeId(val ?? '')}
                    options={badges.map((b) => ({ value: b.id, label: b.title }))}
                  />
                </Grid>
                <TextArea
                  label="Objetivos de aprendizagem (um por linha)"
                  rows={3}
                  value={objectivesText}
                  onChange={setObjectivesText}
                  placeholder="Dominar contratos TypeScript&#10;Validar acessibilidade em formulários"
                />
                <TextArea
                  label="Pré-requisitos (um por linha)"
                  rows={2}
                  value={requirementsText}
                  onChange={setRequirementsText}
                  placeholder="Conhecimento básico de JavaScript"
                />
                <HStack gap={2}>
                  <Button
                    type="submit"
                    variant="primary"
                    label={isEditing ? 'Salvar Alterações' : 'Criar Curso (Rascunho)'}
                    isLoading={isSubmitting}
                    isDisabled={isSubmitting}
                  />
                  <Button variant="ghost" label="Cancelar" href="/professor/cursos" />
                </HStack>
              </FormLayout>
            </form>
          </Card>
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function TeacherCourseStructurePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const showToast = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newModTitle, setNewModTitle] = useState('');
  const [newModDesc, setNewModDesc] = useState('');
  const [modError, setModError] = useState<string | undefined>();
  const [isAddingMod, setIsAddingMod] = useState(false);

  const [lessonDialogModId, setLessonDialogModId] = useState<string | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonSummary, setNewLessonSummary] = useState('');
  const [newLessonType, setNewLessonType] = useState<LessonContentType>('video');
  const [newLessonDuration, setNewLessonDuration] = useState(15);
  const [newLessonVideoUrl, setNewLessonVideoUrl] = useState('');
  const [newLessonErr, setNewLessonErr] = useState<string | undefined>();

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'module' | 'lesson';
    id: string;
    title: string;
  } | null>(null);

  const loadStructure = useCallback(async () => {
    if (!courseId) return;
    setIsLoading(true);
    setError(null);
    try {
      const detail = await services.courses.getCourseById(courseId);
      setCourse(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar estrutura do curso.');
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadStructure();
  }, [loadStructure]);

  async function handleAddModule(e: FormEvent) {
    e.preventDefault();
    if (!courseId || isAddingMod) return;
    const err = validateRequired(newModTitle, 'Título do módulo');
    setModError(err);
    if (err) return;

    setIsAddingMod(true);
    try {
      await services.courses.createModule(courseId, {
        title: newModTitle,
        description: newModDesc,
      });
      setNewModTitle('');
      setNewModDesc('');
      showToast({ body: 'Módulo adicionado ao curso.', type: 'info' });
      await loadStructure();
    } catch (errCreate) {
      showToast({
        body: errCreate instanceof Error ? errCreate.message : 'Erro ao criar módulo.',
        type: 'error',
      });
    } finally {
      setIsAddingMod(false);
    }
  }

  async function handleMoveModule(modules: CourseModule[], index: number, delta: -1 | 1) {
    if (!courseId) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= modules.length) return;
    const reordered = [...modules];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await services.courses.reorderModules(
      courseId,
      reordered.map((m) => m.id),
    );
    showToast({ body: 'Ordem dos módulos atualizada.', type: 'info' });
    await loadStructure();
  }

  async function handleMoveLesson(mod: CourseModule, index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= mod.lessons.length) return;
    const reordered = [...mod.lessons];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await services.courses.reorderLessons(
      mod.id,
      reordered.map((l) => l.id),
    );
    showToast({ body: 'Ordem das aulas atualizada.', type: 'info' });
    await loadStructure();
  }

  async function handleCreateLesson(e: FormEvent) {
    e.preventDefault();
    if (!lessonDialogModId) return;
    const err = validateRequired(newLessonTitle, 'Título da aula');
    setNewLessonErr(err);
    if (err) return;

    try {
      await services.courses.createLesson(lessonDialogModId, {
        title: newLessonTitle,
        summary: newLessonSummary || 'Aula do curso.',
        contentType: newLessonType,
        durationMinutes: newLessonDuration,
        videoUrl:
          newLessonType === 'video' || newLessonType === 'mixed'
            ? newLessonVideoUrl.trim() || undefined
            : undefined,
        textContent:
          newLessonType === 'text' || newLessonType === 'mixed'
            ? '## Conteúdo da Aula\n\nEdite este texto no editor completo da aula.'
            : undefined,
        isPreviewFree: false,
      });
      setLessonDialogModId(null);
      setNewLessonTitle('');
      setNewLessonSummary('');
      setNewLessonVideoUrl('');
      showToast({ body: 'Aula criada com sucesso.', type: 'info' });
      await loadStructure();
    } catch (createErr) {
      showToast({
        body: createErr instanceof Error ? createErr.message : 'Erro ao criar aula.',
        type: 'error',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'module') {
        await services.courses.deleteModule(deleteTarget.id);
      } else {
        await services.courses.deleteLesson(deleteTarget.id);
      }
      showToast({ body: `${deleteTarget.title} removido.`, type: 'info' });
      setDeleteTarget(null);
      await loadStructure();
    } catch (delErr) {
      showToast({
        body: delErr instanceof Error ? delErr.message : 'Erro ao excluir item.',
        type: 'error',
      });
    }
  }

  async function handlePublishCourse() {
    if (!courseId) return;
    try {
      await services.courses.updateCourseStatus(courseId, 'published');
      showToast({
        body: 'Curso publicado no catálogo! Alunos já podem visualizar e matricular-se.',
        type: 'info',
      });
      await loadStructure();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao publicar curso.',
        type: 'error',
      });
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title={course ? `Estrutura: ${course.title}` : 'Organizar Módulos e Aulas'}
        subtitle="Adicione módulos, crie aulas, reordene a trilha e publique quando estiver pronto."
        breadcrumbs={[
          { label: 'Meus Cursos', href: '/professor/cursos' },
          {
            label: course?.title ?? 'Curso',
            href: courseId ? `/professor/cursos/${courseId}/editar` : undefined,
          },
          { label: 'Estrutura' },
        ]}
        actions={
          course && (
            <HStack gap={2} wrap="wrap">
              <Button
                variant="secondary"
                label="Preview como Aluno"
                href={`/professor/cursos/${course.id}/preview`}
              />
              {course.status !== 'published' && (
                <Button
                  variant="primary"
                  label="Publicar Curso"
                  onClick={() => void handlePublishCourse()}
                />
              )}
            </HStack>
          )
        }
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!course}
        emptyTitle="Curso não encontrado"
        onRetry={() => void loadStructure()}
      >
        {course && (
          <VStack gap={4}>
            {/* Adicionar Modulo */}
            <Card padding={4}>
              <form onSubmit={(e) => void handleAddModule(e)} noValidate>
                <VStack gap={3}>
                  <Heading level={3}>Adicionar Novo Módulo</Heading>
                  <Grid columns={{ minWidth: 240 }} gap={3}>
                    <TextInput
                      label="Título do módulo"
                      isRequired
                      value={newModTitle}
                      onChange={setNewModTitle}
                      placeholder="Ex.: Módulo 1 — Fundamentos"
                      status={modError ? { type: 'error', message: modError } : undefined}
                    />
                    <TextInput
                      label="Descrição breve (opcional)"
                      value={newModDesc}
                      onChange={setNewModDesc}
                      placeholder="Objetivo deste módulo"
                    />
                  </Grid>
                  <HStack>
                    <Button
                      type="submit"
                      variant="primary"
                      label="Adicionar Módulo"
                      isLoading={isAddingMod}
                      isDisabled={isAddingMod}
                    />
                  </HStack>
                </VStack>
              </form>
            </Card>

            {/* Lista de Modulos e Aulas */}
            {course.modules.length === 0 ? (
              <Banner
                status="info"
                title="Nenhum módulo criado ainda"
                description="Adicione o primeiro módulo acima para começar a cadastrar aulas."
              />
            ) : (
              course.modules.map((mod, modIdx) => (
                <Card key={mod.id} padding={4}>
                  <VStack gap={3}>
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                      <VStack gap={0.5}>
                        <HStack gap={2} vAlign="center">
                          <Badge label={`Módulo ${modIdx + 1}`} variant="purple" />
                          <Heading level={3}>{mod.title}</Heading>
                        </HStack>
                        {mod.description && (
                          <Text size="sm" color="secondary">
                            {mod.description}
                          </Text>
                        )}
                      </VStack>

                      <HStack gap={1} wrap="wrap">
                        <Button
                          size="sm"
                          variant="ghost"
                          label="Subir"
                          isDisabled={modIdx === 0}
                          onClick={() => void handleMoveModule(course.modules, modIdx, -1)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          label="Descer"
                          isDisabled={modIdx === course.modules.length - 1}
                          onClick={() => void handleMoveModule(course.modules, modIdx, 1)}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Nova Aula"
                          onClick={() => setLessonDialogModId(mod.id)}
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          label="Excluir Módulo"
                          onClick={() =>
                            setDeleteTarget({ kind: 'module', id: mod.id, title: mod.title })
                          }
                        />
                      </HStack>
                    </HStack>

                    {mod.lessons.length === 0 ? (
                      <Text size="sm" color="secondary">
                        Nenhuma aula neste módulo ainda. Clique em "Nova Aula".
                      </Text>
                    ) : (
                      <List hasDividers>
                        {mod.lessons.map((les: Lesson, lesIdx: number) => (
                          <ListItem
                            key={les.id}
                            label={`${lesIdx + 1}. ${les.title}`}
                            description={`${lessonTypeLabelMap[les.contentType]} • ${
                              les.durationMinutes
                            } min • ${les.materials.length} material(is)`}
                            endContent={
                              <HStack gap={1} wrap="wrap">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  label="↑"
                                  isDisabled={lesIdx === 0}
                                  onClick={() => void handleMoveLesson(mod, lesIdx, -1)}
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  label="↓"
                                  isDisabled={lesIdx === mod.lessons.length - 1}
                                  onClick={() => void handleMoveLesson(mod, lesIdx, 1)}
                                />
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  label="Editar Aula & Materiais"
                                  href={`/professor/cursos/${course.id}/aulas/${les.id}/editar`}
                                />
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  label="Excluir"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'lesson',
                                      id: les.id,
                                      title: les.title,
                                    })
                                  }
                                />
                              </HStack>
                            }
                          />
                        ))}
                      </List>
                    )}
                  </VStack>
                </Card>
              ))
            )}
          </VStack>
        )}
      </DataStateWrapper>

      {/* Dialogo Nova Aula */}
      <Dialog
        isOpen={Boolean(lessonDialogModId)}
        onOpenChange={(open) => {
          if (!open) setLessonDialogModId(null);
        }}
        width={480}
      >
        <DialogHeader
          title="Adicionar Nova Aula"
          subtitle="Você poderá editar texto completo, vídeo e anexar arquivos na sequência."
          onOpenChange={() => setLessonDialogModId(null)}
        />
        <form onSubmit={(e) => void handleCreateLesson(e)} noValidate>
          <VStack gap={3} paddingBlockStart={3}>
            <TextInput
              label="Título da aula"
              isRequired
              value={newLessonTitle}
              onChange={setNewLessonTitle}
              placeholder="Ex.: Padrões de Composição"
              status={newLessonErr ? { type: 'error', message: newLessonErr } : undefined}
            />
            <TextInput
              label="Resumo curto"
              value={newLessonSummary}
              onChange={setNewLessonSummary}
              placeholder="O que o aluno aprenderá nesta aula"
            />
            <Grid columns={2} gap={3}>
              <Selector
                label="Formato"
                value={newLessonType}
                onChange={(val) => setNewLessonType((val as LessonContentType) ?? 'video')}
                options={[
                  { value: 'video', label: 'Vídeo' },
                  { value: 'text', label: 'Texto (Markdown)' },
                  { value: 'file', label: 'Arquivo' },
                  { value: 'mixed', label: 'Conteúdo Misto' },
                ]}
              />
              <NumberInput
                label="Duração (min)"
                min={1}
                max={300}
                isIntegerOnly
                value={newLessonDuration}
                onChange={setNewLessonDuration}
              />
            </Grid>
            {(newLessonType === 'video' || newLessonType === 'mixed') && (
              <TextInput
                label="URL do Vídeo (YouTube, Vimeo ou MP4)"
                value={newLessonVideoUrl}
                onChange={setNewLessonVideoUrl}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            )}
            <HStack hAlign="end" gap={2}>
              <Button
                variant="ghost"
                label="Cancelar"
                onClick={() => setLessonDialogModId(null)}
              />
              <Button type="submit" variant="primary" label="Criar Aula" />
            </HStack>
          </VStack>
        </form>
      </Dialog>

      <ConfirmActionDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Confirmar exclusão"
        description={`Tem certeza que deseja excluir "${deleteTarget?.title ?? ''}"? Esta ação é permanente.`}
        confirmLabel="Excluir"
        onConfirm={handleConfirmDelete}
      />
    </VStack>
  );
}

export function TeacherLessonEditorPage() {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const navigate = useNavigate();
  const showToast = useToast();

  const [courseTitle, setCourseTitle] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [contentType, setContentType] = useState<LessonContentType>('video');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [videoUrl, setVideoUrl] = useState('');
  const [textContent, setTextContent] = useState('');
  const [isPreviewFree, setIsPreviewFree] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [unavailableReason, setUnavailableReason] = useState('');
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [titleError, setTitleError] = useState<string | undefined>();

  const loadLesson = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setIsLoading(true);
    try {
      const course = await services.courses.getCourseById(courseId);
      if (course) {
        setCourseTitle(course.title);
        const found = course.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
        if (found) {
          setTitle(found.title);
          setSummary(found.summary);
          setContentType(found.contentType);
          setDurationMinutes(found.durationMinutes);
          setVideoUrl(found.videoUrl ?? '');
          setTextContent(found.textContent ?? '');
          setIsPreviewFree(found.isPreviewFree);
          setIsUnavailable(Boolean(found.isUnavailable));
          setUnavailableReason(found.unavailableReason ?? '');
          setMaterials(found.materials);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [courseId, lessonId]);

  useEffect(() => {
    void loadLesson();
  }, [loadLesson]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!lessonId || isSaving) return;

    const err = validateRequired(title, 'Título da aula');
    setTitleError(err);
    if (err) return;

    setIsSaving(true);
    try {
      await services.courses.updateLesson(lessonId, {
        title,
        summary,
        contentType,
        durationMinutes,
        videoUrl,
        textContent,
        isPreviewFree,
        isUnavailable,
        unavailableReason,
      });
      showToast({ body: 'Aula atualizada com sucesso.', type: 'info' });
      navigate(`/professor/cursos/${courseId}/estrutura`);
    } catch (saveErr) {
      showToast({
        body: saveErr instanceof Error ? saveErr.message : 'Erro ao salvar aula.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Editor de Aula e Materiais"
        subtitle={courseTitle ? `Curso: ${courseTitle}` : undefined}
        breadcrumbs={[
          { label: 'Meus Cursos', href: '/professor/cursos' },
          {
            label: 'Estrutura',
            href: courseId ? `/professor/cursos/${courseId}/estrutura` : undefined,
          },
          { label: title || 'Editar Aula' },
        ]}
      />

      <DataStateWrapper isLoading={isLoading} onRetry={() => void loadLesson()}>
        <Grid columns={{ minWidth: 280 }} gap={4}>
          <Card padding={4}>
            <form onSubmit={(e) => void handleSave(e)} noValidate>
              <FormLayout>
                <TextInput
                  label="Título da aula"
                  isRequired
                  value={title}
                  onChange={setTitle}
                  status={titleError ? { type: 'error', message: titleError } : undefined}
                />
                <TextInput label="Resumo" value={summary} onChange={setSummary} />
                <Grid columns={2} gap={3}>
                  <Selector
                    label="Tipo de conteúdo"
                    value={contentType}
                    onChange={(val) => setContentType((val as LessonContentType) ?? 'video')}
                    options={[
                      { value: 'video', label: 'Vídeo' },
                      { value: 'text', label: 'Texto (Markdown)' },
                      { value: 'file', label: 'Arquivo' },
                      { value: 'mixed', label: 'Conteúdo Misto' },
                    ]}
                  />
                  <NumberInput
                    label="Duração (min)"
                    min={1}
                    max={300}
                    isIntegerOnly
                    value={durationMinutes}
                    onChange={setDurationMinutes}
                  />
                </Grid>
                {(contentType === 'video' || contentType === 'mixed') && (
                  <TextInput
                    label="URL do vídeo (YouTube, Vimeo ou arquivo MP4)"
                    value={videoUrl}
                    onChange={setVideoUrl}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                )}
                <TextArea
                  label="Conteúdo textual (Markdown)"
                  rows={6}
                  value={textContent}
                  onChange={setTextContent}
                  placeholder="## Tópico da aula&#10;Escreva explicações em Markdown..."
                />
                <CheckboxInput
                  label="Disponibilizar como amostra grátis na página pública do curso"
                  value={isPreviewFree}
                  onChange={setIsPreviewFree}
                />
                <CheckboxInput
                  label="Marcar aula como em manutenção temporária"
                  value={isUnavailable}
                  onChange={setIsUnavailable}
                />
                {isUnavailable && (
                  <TextInput
                    label="Motivo da manutenção (exibido ao aluno)"
                    value={unavailableReason}
                    onChange={setUnavailableReason}
                    placeholder="Ex.: Vídeo em regravação para a versão mais recente."
                  />
                )}
                <HStack gap={2}>
                  <Button
                    type="submit"
                    variant="primary"
                    label="Salvar Aula"
                    isLoading={isSaving}
                    isDisabled={isSaving}
                  />
                  <Button
                    variant="ghost"
                    label="Voltar"
                    href={courseId ? `/professor/cursos/${courseId}/estrutura` : '/professor/cursos'}
                  />
                </HStack>
              </FormLayout>
            </form>
          </Card>

          <VStack gap={4}>
            {lessonId && (
              <Card padding={4}>
                <VStack gap={3}>
                  <Heading level={3}>Materiais Complementares (Supabase Storage)</Heading>
                  <MaterialFileUploader
                    lessonId={lessonId}
                    materials={materials}
                    onMaterialAdded={(mat) => setMaterials((prev) => [...prev, mat])}
                    onMaterialRemoved={(matId) =>
                      setMaterials((prev) => prev.filter((m) => m.id !== matId))
                    }
                  />
                </VStack>
              </Card>
            )}

            <Card padding={4}>
              <VStack gap={2}>
                <Heading level={3}>Preview do Texto (Markdown)</Heading>
                {textContent.trim() ? (
                  <Markdown>{textContent}</Markdown>
                ) : (
                  <Text size="sm" color="secondary">
                    Digite algum texto em Markdown ao lado para visualizar o preview formatado.
                  </Text>
                )}
              </VStack>
            </Card>
          </VStack>
        </Grid>
      </DataStateWrapper>
    </VStack>
  );
}

export function TeacherCoursePreviewPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    setIsLoading(true);
    void services.courses
      .getCourseById(courseId)
      .then((data) => {
        setCourse(data);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Erro ao carregar preview.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [courseId]);

  return (
    <VStack gap={4}>
      <PageHeader
        title={course ? `Preview: ${course.title}` : 'Preview do Curso'}
        subtitle="Visualização de como o aluno enxerga o currículo e os metadados."
        actions={
          courseId && (
            <Button
              variant="secondary"
              label="Voltar para Estrutura"
              href={`/professor/cursos/${courseId}/estrutura`}
            />
          )
        }
      />

      <Banner
        status="info"
        title="Modo Preview do Professor"
        description="Mesmo cursos em rascunho podem ser inspecionados aqui antes da publicação oficial."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={!course}
        emptyTitle="Curso não encontrado"
      >
        {course && (
          <Card padding={5}>
            <VStack gap={4}>
              <HStack gap={2} wrap="wrap">
                <Badge label={course.categoryName} variant="purple" />
                <Badge label={courseLevelLabelMap[course.level]} variant="neutral" />
                <Badge label={courseStatusLabelMap[course.status]} variant="warning" />
              </HStack>
              <Heading level={2}>{course.title}</Heading>
              <Text color="secondary">{course.subtitle}</Text>
              <Text>{course.description}</Text>
              <Heading level={3}>Currículo ({course.modulesCount} módulos)</Heading>
              <CurriculumAccordion modules={course.modules} canAccessAllLessons />
            </VStack>
          </Card>
        )}
      </DataStateWrapper>
    </VStack>
  );
}
