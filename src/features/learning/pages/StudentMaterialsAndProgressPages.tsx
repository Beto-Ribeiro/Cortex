import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { DataStateWrapper } from '@/components/common/DataStateWrapper';
import { PageHeader } from '@/components/common/PageHeader';
import { StatMetricCard } from '@/components/common/StatMetricCard';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BadgeCard } from '@/features/badges/components/BadgeCard';
import { formatFileSize } from '@/lib/formatters';
import { validateRequired } from '@/lib/validators';
import { services } from '@/services/service-registry';
import type { CourseMaterial } from '@/types/domain.types';
import type {
  EnrollmentWithCourse,
  StudentBadgeStatus,
  StudentOverallProgress,
} from '@/types/dto.types';

interface MaterialWithCourse {
  material: CourseMaterial;
  courseTitle: string;
  lessonTitle: string;
}

const PREFS_STORAGE_KEY = 'cortex_student_prefs_v1';

interface StudentPreferences {
  autoplayNext: boolean;
  achievementNotifications: boolean;
  compactCurriculum: boolean;
}

function loadPreferences(): StudentPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { autoplayNext: true, achievementNotifications: true, compactCurriculum: false };
    }
    const parsed = JSON.parse(raw) as Partial<StudentPreferences>;
    return {
      autoplayNext: parsed.autoplayNext ?? true,
      achievementNotifications: parsed.achievementNotifications ?? true,
      compactCurriculum: parsed.compactCurriculum ?? false,
    };
  } catch {
    return { autoplayNext: true, achievementNotifications: true, compactCurriculum: false };
  }
}

export function StudentMaterialsPage() {
  const { currentUser } = useAuth();
  const showToast = useToast();
  const [items, setItems] = useState<MaterialWithCourse[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMaterials = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const enrollments = await services.enrollments.listStudentEnrollments(currentUser.id);
      const details = await Promise.all(
        enrollments.map((e) => services.courses.getCourseById(e.course.id)),
      );
      const collected: MaterialWithCourse[] = [];
      for (const detail of details) {
        if (!detail) continue;
        for (const mod of detail.modules) {
          for (const les of mod.lessons) {
            for (const mat of les.materials) {
              collected.push({
                material: mat,
                courseTitle: detail.title,
                lessonTitle: les.title,
              });
            }
          }
        }
      }
      setItems(collected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar materiais.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  const filtered = items.filter((entry) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      entry.material.title.toLowerCase().includes(q) ||
      entry.courseTitle.toLowerCase().includes(q) ||
      entry.material.filename.toLowerCase().includes(q)
    );
  });

  async function handleDownload(materialId: string) {
    try {
      const res = await services.files.getMaterialDownloadUrl(materialId);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao abrir material para download.',
        type: 'error',
      });
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Materiais Complementares"
        subtitle="Todos os PDFs, guias e arquivos de apoio disponíveis nos seus cursos matriculados."
      />

      <TextInput
        label="Buscar materiais"
        isLabelHidden
        placeholder="Filtrar por nome do arquivo ou curso..."
        startIcon="search"
        hasClear
        value={search}
        onChange={setSearch}
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={filtered.length === 0}
        emptyTitle="Nenhum material disponível"
        emptyDescription="Matricule-se em cursos que possuem anexos ou limpe o filtro de busca."
        emptyAction={<Button variant="primary" label="Ver Meus Cursos" href="/aluno/cursos" />}
        onRetry={() => void loadMaterials()}
      >
        <Card padding={3}>
          <List hasDividers>
            {filtered.map((entry) => (
              <ListItem
                key={entry.material.id}
                label={entry.material.title}
                description={`${entry.courseTitle} • ${entry.lessonTitle} • ${formatFileSize(
                  entry.material.sizeBytes,
                )}`}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label="Baixar Material"
                    onClick={() => void handleDownload(entry.material.id)}
                  />
                }
              />
            ))}
          </List>
        </Card>
      </DataStateWrapper>
    </VStack>
  );
}

export function StudentProgressPage() {
  const { currentUser } = useAuth();
  const [overall, setOverall] = useState<StudentOverallProgress | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentWithCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const [summary, list] = await Promise.all([
        services.progress.getStudentOverallProgress(currentUser.id),
        services.enrollments.listStudentEnrollments(currentUser.id),
      ]);
      setOverall(summary);
      setEnrollments(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar relatório de progresso.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Meu Progresso"
        subtitle="Visão consolidada de evolução por curso e horas dedicadas ao estudo."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={enrollments.length === 0}
        emptyTitle="Sem registros de progresso ainda"
        emptyDescription="Inicie um curso para acompanhar seu avanço percentual aqui."
        emptyAction={<Button variant="primary" label="Explorar Catálogo" href="/catalogo" />}
        onRetry={() => void loadProgress()}
      >
        <VStack gap={5}>
          {overall && (
            <Grid columns={{ minWidth: 200 }} gap={4}>
              <StatMetricCard label="Média Geral" value={`${overall.averageProgressPercent}%`} />
              <StatMetricCard label="Aulas Concluídas" value={overall.totalLessonsCompleted} />
              <StatMetricCard label="Horas Estudadas" value={`${overall.estimatedHoursStudied}h`} />
              <StatMetricCard label="Cursos Finalizados" value={overall.completedCoursesCount} />
            </Grid>
          )}

          <VStack gap={3}>
            {enrollments.map((item) => (
              <Card key={item.enrollment.id} padding={4}>
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                    <Heading level={3}>{item.course.title}</Heading>
                    <Badge
                      label={item.progress.isCompleted ? 'Concluído' : 'Em andamento'}
                      variant={item.progress.isCompleted ? 'success' : 'info'}
                    />
                  </HStack>
                  <ProgressBar
                    label="Progresso"
                    isLabelHidden
                    value={item.progress.percentage}
                    hasValueLabel
                    variant={item.progress.isCompleted ? 'success' : 'accent'}
                  />
                  <Text size="sm" color="secondary">
                    {item.progress.completedLessons} de {item.progress.totalLessons} aulas
                    concluídas
                  </Text>
                </VStack>
              </Card>
            ))}
          </VStack>
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function StudentBadgesPage() {
  const { currentUser } = useAuth();
  const [badges, setBadges] = useState<StudentBadgeStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBadges = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError(null);
    try {
      const list = await services.badges.listStudentBadges(currentUser.id);
      setBadges(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar badges.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadBadges();
  }, [loadBadges]);

  const unlocked = badges.filter((b) => b.isUnlocked);
  const locked = badges.filter((b) => !b.isUnlocked);

  return (
    <VStack gap={5}>
      <PageHeader
        title="Meus Badges e Conquistas"
        subtitle="Medalhas desbloqueadas automaticamente conforme você avança nas aulas e conclui cursos."
      />

      <DataStateWrapper
        isLoading={isLoading}
        error={error}
        isEmpty={badges.length === 0}
        emptyTitle="Nenhum badge cadastrado na plataforma"
        onRetry={() => void loadBadges()}
      >
        <VStack gap={5}>
          <VStack gap={3}>
            <Heading level={2}>Conquistados ({unlocked.length})</Heading>
            {unlocked.length === 0 ? (
              <Text color="secondary" size="sm">
                Você ainda não conquistou badges. Conclua aulas para desbloquear!
              </Text>
            ) : (
              <Grid columns={{ minWidth: 250 }} gap={4}>
                {unlocked.map((item) => (
                  <BadgeCard key={item.badge.id} item={item} />
                ))}
              </Grid>
            )}
          </VStack>

          <VStack gap={3}>
            <Heading level={2}>Ainda Bloqueados ({locked.length})</Heading>
            {locked.length === 0 ? (
              <Banner
                status="success"
                title="Coleção completa!"
                description="Você desbloqueou todos os badges disponíveis na plataforma."
              />
            ) : (
              <Grid columns={{ minWidth: 250 }} gap={4}>
                {locked.map((item) => (
                  <BadgeCard key={item.badge.id} item={item} />
                ))}
              </Grid>
            )}
          </VStack>
        </VStack>
      </DataStateWrapper>
    </VStack>
  );
}

export function StudentProfilePage() {
  const { currentUser, refreshCurrentUser } = useAuth();
  const showToast = useToast();

  const [name, setName] = useState(currentUser?.name ?? '');
  const [title, setTitle] = useState(currentUser?.title ?? '');
  const [specialty, setSpecialty] = useState(currentUser?.specialty ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setTitle(currentUser.title ?? '');
      setSpecialty(currentUser.specialty ?? '');
      setBio(currentUser.bio ?? '');
    }
  }, [currentUser]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!currentUser || isSaving) return;

    const err = validateRequired(name, 'Nome completo');
    setNameError(err);
    if (err) return;

    setIsSaving(true);
    try {
      await services.users.updateUserProfile(currentUser.id, {
        name,
        title,
        specialty,
        bio,
      });
      await refreshCurrentUser();
      showToast({
        body: 'Perfil atualizado com sucesso.',
        type: 'info',
      });
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : 'Erro ao atualizar perfil.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Meu Perfil"
        subtitle="Gerencie suas informações acadêmicas e profissionais na plataforma."
      />

      <Card padding={5} maxWidth={680}>
        <form onSubmit={(e) => void handleSave(e)} noValidate>
          <FormLayout>
            <TextInput
              label="Nome de exibição"
              isRequired
              value={name}
              onChange={setName}
              status={nameError ? { type: 'error', message: nameError } : undefined}
            />
            <TextInput label="E-mail da conta" value={currentUser?.email ?? ''} isReadOnly />
            <TextInput
              label="Título / Ocupação"
              value={title}
              onChange={setTitle}
              placeholder="Ex.: Desenvolvedor Frontend"
            />
            <TextInput
              label="Área de Interesse"
              value={specialty}
              onChange={setSpecialty}
              placeholder="Ex.: React & Arquitetura"
            />
            <TextArea
              label="Biografia"
              rows={3}
              value={bio}
              onChange={setBio}
              placeholder="Conte brevemente seus objetivos de aprendizado..."
            />
            <Button
              type="submit"
              variant="primary"
              label="Salvar Alterações"
              isLoading={isSaving}
              isDisabled={isSaving}
            />
          </FormLayout>
        </form>
      </Card>
    </VStack>
  );
}

export function StudentSettingsPage() {
  const showToast = useToast();
  const [prefs, setPrefs] = useState<StudentPreferences>(() => loadPreferences());

  function handleSave() {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage quota errors
    }
    showToast({
      body: 'Preferências de estudo salvas.',
      type: 'info',
    });
  }

  return (
    <VStack gap={5}>
      <PageHeader
        title="Configurações do Aluno"
        subtitle="Ajuste preferências da sua experiência de estudo."
      />

      <Card padding={5} maxWidth={680}>
        <VStack gap={4}>
          <Switch
            label="Avançar automaticamente para a próxima aula"
            description="Sugere a aula seguinte imediatamente ao marcar a atual como concluída."
            value={prefs.autoplayNext}
            onChange={(val) => setPrefs((p) => ({ ...p, autoplayNext: val }))}
          />
          <Switch
            label="Notificações visuais de conquistas"
            description="Exibe diálogo celebratório ao desbloquear um novo badge."
            value={prefs.achievementNotifications}
            onChange={(val) => setPrefs((p) => ({ ...p, achievementNotifications: val }))}
          />
          <Switch
            label="Modo compacto na lista de módulos"
            description="Reduz o espaçamento vertical na barra lateral do visualizador de aula."
            value={prefs.compactCurriculum}
            onChange={(val) => setPrefs((p) => ({ ...p, compactCurriculum: val }))}
          />
          <HStack>
            <Button variant="primary" label="Salvar Preferências" onClick={handleSave} />
          </HStack>
        </VStack>
      </Card>
    </VStack>
  );
}
