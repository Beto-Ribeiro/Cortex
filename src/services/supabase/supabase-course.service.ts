import { getSupabaseClient } from '@/lib/supabase';
import { slugify } from '@/lib/validators';
import type { CourseService } from '@/services/contracts/course.service';
import type {
  Category,
  CourseLevel,
  CourseModule,
  CourseStatus,
  Lesson,
  LessonContentType,
  UserRole,
} from '@/types/domain.types';
import type {
  AdminCourseFilterInput,
  CategoryListItem,
  CourseDetail,
  CourseFilterInput,
  CourseSummary,
  UpsertCategoryInput,
  UpsertCourseInput,
  UpsertLessonInput,
  UpsertModuleInput,
} from '@/types/dto.types';
import { recordAuditLog } from './audit-logger';

const MATERIALS_BUCKET = 'course-materials';

interface CourseRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category_id: string;
  teacher_id: string;
  level: CourseLevel;
  status: CourseStatus;
  estimated_hours: number;
  thumbnail_accent: string;
  objectives: string[];
  requirements: string[];
  badge_id?: string | null;
  moderation_note?: string | null;
  created_at: string;
  updated_at: string;
}

interface InstructorRow {
  id: string;
  name: string;
  email?: string | null;
  role?: UserRole;
  status?: 'active' | 'suspended';
  title?: string | null;
  bio?: string | null;
  avatar_label?: string | null;
  specialty?: string | null;
  created_at?: string;
  updated_at?: string;
}

export class SupabaseCourseService implements CourseService {
  private async fetchInstructorsMap(teacherIds: string[]): Promise<Map<string, InstructorRow>> {
    const uniqueIds = Array.from(new Set(teacherIds.filter(Boolean)));
    if (uniqueIds.length === 0) return new Map();

    const supabase = getSupabaseClient();
    const { data: rpcData, error: rpcErr } = await supabase.rpc('get_course_instructors', {
      p_user_ids: uniqueIds,
    });

    if (!rpcErr && Array.isArray(rpcData)) {
      return new Map((rpcData as InstructorRow[]).map((t) => [t.id, t]));
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, title, bio, avatar_label, specialty, created_at, updated_at')
      .in('id', uniqueIds);

    return new Map(((profileData ?? []) as InstructorRow[]).map((t) => [t.id, t]));
  }

  private async fetchEnrollmentCountsMap(courseIds: string[]): Promise<Map<string, number>> {
    const uniqueIds = Array.from(new Set(courseIds.filter(Boolean)));
    if (uniqueIds.length === 0) return new Map();

    const supabase = getSupabaseClient();
    const { data: rpcCounts, error: rpcErr } = await supabase.rpc(
      'get_course_enrollment_counts',
      { p_course_ids: uniqueIds },
    );

    if (!rpcErr && Array.isArray(rpcCounts)) {
      return new Map(
        (rpcCounts as Array<{ course_id: string; active_count: number | string }>).map((r) => [
          r.course_id,
          Number(r.active_count) || 0,
        ]),
      );
    }

    const { data: enrs } = await supabase
      .from('enrollments')
      .select('course_id, status')
      .in('course_id', uniqueIds)
      .neq('status', 'cancelled');

    const map = new Map<string, number>();
    for (const row of (enrs ?? []) as Array<{ course_id: string }>) {
      map.set(row.course_id, (map.get(row.course_id) ?? 0) + 1);
    }
    return map;
  }

  private async hydrateSummaries(rows: CourseRow[]): Promise<CourseSummary[]> {
    if (rows.length === 0) return [];

    const supabase = getSupabaseClient();
    const courseIds = rows.map((r) => r.id);
    const teacherIds = rows.map((r) => r.teacher_id);

    const [{ data: cats }, teacherMap, { data: mods }, { data: lessons }, countsMap] =
      await Promise.all([
        supabase.from('categories').select('id, name, slug'),
        this.fetchInstructorsMap(teacherIds),
        supabase.from('modules').select('id, course_id').in('course_id', courseIds),
        supabase.from('lessons').select('id, course_id').in('course_id', courseIds),
        this.fetchEnrollmentCountsMap(courseIds),
      ]);

    const catMap = new Map(
      ((cats ?? []) as Array<{ id: string; name: string; slug: string }>).map((c) => [c.id, c]),
    );

    return rows.map((row) => {
      const cat = catMap.get(row.category_id);
      const teacher = teacherMap.get(row.teacher_id);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        subtitle: row.subtitle,
        description: row.description,
        categoryId: row.category_id,
        teacherId: row.teacher_id,
        level: row.level,
        status: row.status,
        estimatedHours: row.estimated_hours,
        thumbnailAccent: row.thumbnail_accent,
        objectives: row.objectives ?? [],
        requirements: row.requirements ?? [],
        badgeId: row.badge_id ?? undefined,
        moderationNote: row.moderation_note ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        categoryName: cat?.name ?? 'Geral',
        categorySlug: cat?.slug ?? 'geral',
        teacherName: teacher?.name ?? 'Docente Cortex',
        teacherTitle: teacher?.title ?? undefined,
        modulesCount: ((mods ?? []) as Array<{ course_id: string }>).filter(
          (m) => m.course_id === row.id,
        ).length,
        lessonsCount: ((lessons ?? []) as Array<{ course_id: string }>).filter(
          (l) => l.course_id === row.id,
        ).length,
        enrolledStudentsCount: countsMap.get(row.id) ?? 0,
      };
    });
  }

  private applyFilters(list: CourseSummary[], filter?: CourseFilterInput): CourseSummary[] {
    let result = [...list];
    if (filter?.categoryId && filter.categoryId !== 'all') {
      result = result.filter((c) => c.categoryId === filter.categoryId);
    }
    if (filter?.categorySlug && filter.categorySlug !== 'all') {
      result = result.filter((c) => c.categorySlug === filter.categorySlug);
    }
    if (filter?.level && filter.level !== 'all') {
      result = result.filter((c) => c.level === filter.level);
    }
    if (filter?.status && filter.status !== 'all') {
      result = result.filter((c) => c.status === filter.status);
    }
    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      result = result.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.teacherName.toLowerCase().includes(q) ||
          c.categoryName.toLowerCase().includes(q),
      );
    }
    if (filter?.sortBy === 'title') {
      result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
    } else if (filter?.sortBy === 'hours') {
      result.sort((a, b) => b.estimatedHours - a.estimatedHours);
    }
    return result;
  }

  async listPublicCourses(filter?: CourseFilterInput): Promise<CourseSummary[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('status', 'published')
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`Erro ao carregar catálogo de cursos: ${error.message}`);
    }

    const hydrated = await this.hydrateSummaries((data ?? []) as CourseRow[]);
    return this.applyFilters(hydrated, filter);
  }

  async listAllCoursesForAdmin(filter?: AdminCourseFilterInput): Promise<CourseSummary[]> {
    const supabase = getSupabaseClient();
    let query = supabase.from('courses').select('*').order('updated_at', { ascending: false });
    if (filter?.teacherId && filter.teacherId !== 'all') {
      query = query.eq('teacher_id', filter.teacherId);
    }
    const { data, error } = await query;
    if (error) {
      throw new Error(`Erro ao carregar cursos: ${error.message}`);
    }

    const hydrated = await this.hydrateSummaries((data ?? []) as CourseRow[]);
    return this.applyFilters(hydrated, filter);
  }

  async listTeacherCourses(
    teacherId: string,
    filter?: CourseFilterInput,
  ): Promise<CourseSummary[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('teacher_id', teacherId)
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`Erro ao carregar cursos do professor: ${error.message}`);
    }

    const hydrated = await this.hydrateSummaries((data ?? []) as CourseRow[]);
    return this.applyFilters(hydrated, filter);
  }

  async getCourseBySlug(
    slug: string,
    viewerRole?: UserRole,
    viewerId?: string,
  ): Promise<CourseDetail | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao buscar curso: ${error.message}`);
    }

    if (!data) return null;
    const row = data as CourseRow;

    if (row.status !== 'published') {
      const canPreview =
        viewerRole === 'admin' || (Boolean(viewerId) && row.teacher_id === viewerId);
      if (!canPreview && viewerId) {
        const { data: enr } = await supabase
          .from('enrollments')
          .select('id')
          .eq('course_id', row.id)
          .eq('student_id', viewerId)
          .neq('status', 'cancelled')
          .maybeSingle();
        if (!enr) return null;
      } else if (!canPreview) {
        return null;
      }
    }

    return this.getCourseById(row.id);
  }

  async getCourseById(courseId: string): Promise<CourseDetail | null> {
    const supabase = getSupabaseClient();
    const { data: courseRow, error } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao carregar curso: ${error.message}`);
    }

    if (!courseRow) return null;
    const row = courseRow as CourseRow;
    const [summary] = await this.hydrateSummaries([row]);

    const [{ data: mods }, { data: lessons }, teacherMap, { data: badgeRow }] = await Promise.all([
      supabase.from('modules').select('*').eq('course_id', courseId).order('sort_order'),
      supabase.from('lessons').select('*').eq('course_id', courseId).order('sort_order'),
      this.fetchInstructorsMap([row.teacher_id]),
      row.badge_id
        ? supabase.from('badges').select('*').eq('id', row.badge_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const lessonIds = ((lessons ?? []) as Array<{ id: string }>).map((l) => l.id);
    const { data: mats } =
      lessonIds.length > 0
        ? await supabase.from('course_materials').select('*').in('lesson_id', lessonIds)
        : { data: [] };

    const modules: CourseModule[] = (
      (mods ?? []) as Array<{
        id: string;
        course_id: string;
        title: string;
        description?: string | null;
        sort_order: number;
      }>
    ).map((m) => ({
      id: m.id,
      courseId: m.course_id,
      title: m.title,
      description: m.description ?? undefined,
      order: m.sort_order,
      lessons: (
        (lessons ?? []) as Array<{
          id: string;
          module_id: string;
          course_id: string;
          title: string;
          summary: string;
          sort_order: number;
          content_type: LessonContentType;
          duration_minutes: number;
          video_url?: string | null;
          text_content?: string | null;
          is_preview_free: boolean;
          is_unavailable: boolean;
          unavailable_reason?: string | null;
        }>
      )
        .filter((l) => l.module_id === m.id)
        .map((l) => ({
          id: l.id,
          moduleId: l.module_id,
          courseId: l.course_id,
          title: l.title,
          summary: l.summary,
          order: l.sort_order,
          contentType: l.content_type,
          durationMinutes: l.duration_minutes,
          videoUrl: l.video_url ?? undefined,
          textContent: l.text_content ?? undefined,
          isPreviewFree: l.is_preview_free,
          isUnavailable: l.is_unavailable,
          unavailableReason: l.unavailable_reason ?? undefined,
          materials: (
            (mats ?? []) as Array<{
              id: string;
              lesson_id: string;
              title: string;
              filename: string;
              mime_type: string;
              size_bytes: number;
              storage_path?: string | null;
              preview_url?: string | null;
              created_at: string;
            }>
          )
            .filter((mat) => mat.lesson_id === l.id)
            .map((mat) => {
              const resolvedUrl =
                mat.preview_url ??
                (mat.storage_path
                  ? supabase.storage.from(MATERIALS_BUCKET).getPublicUrl(mat.storage_path).data
                      .publicUrl
                  : undefined);
              return {
                id: mat.id,
                lessonId: mat.lesson_id,
                title: mat.title,
                filename: mat.filename,
                mimeType: mat.mime_type,
                sizeBytes: Number(mat.size_bytes) || 0,
                storagePath: mat.storage_path ?? undefined,
                downloadUrl: resolvedUrl,
                createdAt: mat.created_at,
              };
            }),
        })),
    }));

    const t = teacherMap.get(row.teacher_id);

    return {
      ...summary,
      modules,
      badge: badgeRow
        ? {
            id: (badgeRow as { id: string }).id,
            title: (badgeRow as { title: string }).title,
            description: (badgeRow as { description: string }).description,
            iconName: (badgeRow as { icon_name: string }).icon_name,
            rarity: (badgeRow as { rarity: 'common' | 'rare' | 'epic' | 'legendary' }).rarity,
            criteriaType: (badgeRow as { criteria_type: 'course_completion' }).criteria_type,
            createdAt: (badgeRow as { created_at: string }).created_at,
          }
        : undefined,
      teacher: t
        ? {
            id: t.id,
            name: t.name,
            email: t.email ?? '',
            role: t.role ?? 'teacher',
            status: t.status ?? 'active',
            title: t.title ?? undefined,
            bio: t.bio ?? undefined,
            avatarLabel: t.avatar_label ?? 'PR',
            specialty: t.specialty ?? undefined,
            createdAt: t.created_at ?? row.created_at,
            updatedAt: t.updated_at ?? row.updated_at,
          }
        : {
            id: row.teacher_id,
            name: summary.teacherName,
            email: '',
            role: 'teacher',
            status: 'active',
            avatarLabel: 'PR',
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
    };
  }

  async createCourse(teacherId: string, input: UpsertCourseInput): Promise<CourseDetail> {
    const supabase = getSupabaseClient();
    const id = `course-${crypto.randomUUID().slice(0, 8)}`;
    const baseSlug = slugify(input.slug || input.title) || 'curso';

    const { data: existingSlug } = await supabase
      .from('courses')
      .select('id')
      .eq('slug', baseSlug)
      .maybeSingle();

    const slug = existingSlug ? `${baseSlug}-${id.slice(-4)}` : baseSlug;

    const { error } = await supabase.from('courses').insert({
      id,
      slug,
      title: input.title.trim(),
      subtitle: input.subtitle.trim(),
      description: input.description.trim(),
      category_id: input.categoryId,
      teacher_id: teacherId,
      level: input.level,
      status: 'draft',
      estimated_hours: input.estimatedHours,
      thumbnail_accent: input.thumbnailAccent || 'purple',
      objectives: input.objectives,
      requirements: input.requirements,
      badge_id: input.badgeId || null,
    });

    if (error) {
      throw new Error(`Erro ao criar curso: ${error.message}`);
    }

    await recordAuditLog({
      action: 'COURSE_CREATED',
      targetType: 'course',
      targetId: id,
      details: `Curso "${input.title.trim()}" criado em rascunho.`,
    });

    const detail = await this.getCourseById(id);
    if (!detail) throw new Error('Curso criado, mas não foi possível carregá-lo.');
    return detail;
  }

  async updateCourse(courseId: string, input: Partial<UpsertCourseInput>): Promise<CourseDetail> {
    const supabase = getSupabaseClient();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.slug !== undefined && input.slug.trim()) patch.slug = slugify(input.slug);
    if (input.subtitle !== undefined) patch.subtitle = input.subtitle.trim();
    if (input.description !== undefined) patch.description = input.description.trim();
    if (input.categoryId !== undefined) patch.category_id = input.categoryId;
    if (input.level !== undefined) patch.level = input.level;
    if (input.estimatedHours !== undefined) patch.estimated_hours = input.estimatedHours;
    if (input.thumbnailAccent !== undefined) patch.thumbnail_accent = input.thumbnailAccent;
    if (input.objectives !== undefined) patch.objectives = input.objectives;
    if (input.requirements !== undefined) patch.requirements = input.requirements;
    if (input.badgeId !== undefined) patch.badge_id = input.badgeId || null;

    const { error } = await supabase.from('courses').update(patch).eq('id', courseId);
    if (error) {
      throw new Error(`Erro ao atualizar curso: ${error.message}`);
    }

    const detail = await this.getCourseById(courseId);
    if (!detail) throw new Error('Curso não encontrado.');
    return detail;
  }

  async updateCourseStatus(
    courseId: string,
    status: CourseStatus,
    moderationNote?: string,
  ): Promise<CourseDetail> {
    const supabase = getSupabaseClient();

    if (status === 'published') {
      const { count: lessonsCount } = await supabase
        .from('lessons')
        .select('id', { count: 'exact', head: true })
        .eq('course_id', courseId);

      if (!lessonsCount || lessonsCount < 1) {
        throw new Error('Adicione pelo menos 1 módulo e 1 aula antes de publicar o curso.');
      }

      const { data: settingsRow } = await supabase
        .from('platform_settings')
        .select('require_moderation_before_publish')
        .eq('id', 'global')
        .maybeSingle();

      const requiresModeration = Boolean(
        (settingsRow as { require_moderation_before_publish?: boolean } | null)
          ?.require_moderation_before_publish,
      );

      if (requiresModeration) {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        const { data: caller } = uid
          ? await supabase.from('profiles').select('role').eq('id', uid).maybeSingle()
          : { data: null };

        if ((caller as { role?: UserRole } | null)?.role !== 'admin') {
          await supabase
            .from('courses')
            .update({
              moderation_note: 'Submetido pelo professor para aprovação administrativa.',
              updated_at: new Date().toISOString(),
            })
            .eq('id', courseId);
          throw new Error(
            'A plataforma exige moderação administrativa antes da publicação. Seu curso foi encaminhado para análise.',
          );
        }
      }
    }

    const { error } = await supabase
      .from('courses')
      .update({
        status,
        moderation_note: moderationNote ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', courseId);

    if (error) {
      throw new Error(`Erro ao alterar status do curso: ${error.message}`);
    }

    const detail = await this.getCourseById(courseId);
    if (!detail) throw new Error('Curso não encontrado.');

    await recordAuditLog({
      action:
        status === 'published'
          ? 'COURSE_PUBLISHED'
          : status === 'archived'
            ? 'COURSE_ARCHIVED'
            : 'COURSE_DRAFTED',
      targetType: 'course',
      targetId: courseId,
      details: `Status do curso "${detail.title}" alterado para ${status}.`,
    });

    return detail;
  }

  async deleteCourse(courseId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('courses').delete().eq('id', courseId);
    if (error) {
      throw new Error(`Erro ao excluir curso: ${error.message}`);
    }
    await recordAuditLog({
      action: 'COURSE_DELETED',
      targetType: 'course',
      targetId: courseId,
      details: `Curso ${courseId} removido permanentemente.`,
    });
  }

  async createModule(courseId: string, input: UpsertModuleInput): Promise<CourseModule> {
    const supabase = getSupabaseClient();
    const { count } = await supabase
      .from('modules')
      .select('id', { count: 'exact', head: true })
      .eq('course_id', courseId);

    const id = `mod-${crypto.randomUUID().slice(0, 8)}`;
    const order = (count ?? 0) + 1;
    const { error } = await supabase.from('modules').insert({
      id,
      course_id: courseId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      sort_order: order,
    });

    if (error) {
      throw new Error(`Erro ao criar módulo: ${error.message}`);
    }

    return {
      id,
      courseId,
      title: input.title.trim(),
      description: input.description?.trim(),
      order,
      lessons: [],
    };
  }

  async updateModule(moduleId: string, input: UpsertModuleInput): Promise<CourseModule> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('modules')
      .update({
        title: input.title.trim(),
        description: input.description?.trim() || null,
      })
      .eq('id', moduleId)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao atualizar módulo: ${error.message}`);
    }

    const row = data as {
      id: string;
      course_id: string;
      title: string;
      description?: string | null;
      sort_order: number;
    };
    return {
      id: row.id,
      courseId: row.course_id,
      title: row.title,
      description: row.description ?? undefined,
      order: row.sort_order,
      lessons: [],
    };
  }

  async reorderModules(courseId: string, orderedModuleIds: string[]): Promise<CourseModule[]> {
    const supabase = getSupabaseClient();
    for (let i = 0; i < orderedModuleIds.length; i += 1) {
      const { error } = await supabase
        .from('modules')
        .update({ sort_order: i + 1 })
        .eq('id', orderedModuleIds[i])
        .eq('course_id', courseId);

      if (error) {
        throw new Error(`Erro ao reordenar módulos: ${error.message}`);
      }
    }

    const detail = await this.getCourseById(courseId);
    return detail?.modules ?? [];
  }

  async deleteModule(moduleId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('modules').delete().eq('id', moduleId);
    if (error) {
      throw new Error(`Erro ao excluir módulo: ${error.message}`);
    }
  }

  async createLesson(moduleId: string, input: UpsertLessonInput): Promise<Lesson> {
    const supabase = getSupabaseClient();
    const { data: modRow, error: modErr } = await supabase
      .from('modules')
      .select('course_id')
      .eq('id', moduleId)
      .single();

    if (modErr) {
      throw new Error(`Módulo não encontrado: ${modErr.message}`);
    }

    const { count } = await supabase
      .from('lessons')
      .select('id', { count: 'exact', head: true })
      .eq('module_id', moduleId);

    const id = `les-${crypto.randomUUID().slice(0, 8)}`;
    const order = (count ?? 0) + 1;
    const courseId = (modRow as { course_id: string }).course_id;

    const { error } = await supabase.from('lessons').insert({
      id,
      module_id: moduleId,
      course_id: courseId,
      title: input.title.trim(),
      summary: input.summary.trim(),
      sort_order: order,
      content_type: input.contentType,
      duration_minutes: input.durationMinutes,
      video_url: input.videoUrl?.trim() || null,
      text_content: input.textContent?.trim() || null,
      is_preview_free: input.isPreviewFree,
      is_unavailable: Boolean(input.isUnavailable),
      unavailable_reason: input.unavailableReason?.trim() || null,
    });

    if (error) {
      throw new Error(`Erro ao criar aula: ${error.message}`);
    }

    return {
      id,
      moduleId,
      courseId,
      title: input.title.trim(),
      summary: input.summary.trim(),
      order,
      contentType: input.contentType,
      durationMinutes: input.durationMinutes,
      videoUrl: input.videoUrl?.trim() || undefined,
      textContent: input.textContent?.trim() || undefined,
      isPreviewFree: input.isPreviewFree,
      isUnavailable: input.isUnavailable,
      unavailableReason: input.unavailableReason?.trim() || undefined,
      materials: [],
    };
  }

  async updateLesson(lessonId: string, input: Partial<UpsertLessonInput>): Promise<Lesson> {
    const supabase = getSupabaseClient();
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.summary !== undefined) patch.summary = input.summary.trim();
    if (input.contentType !== undefined) patch.content_type = input.contentType;
    if (input.durationMinutes !== undefined) patch.duration_minutes = input.durationMinutes;
    if (input.videoUrl !== undefined) patch.video_url = input.videoUrl.trim() || null;
    if (input.textContent !== undefined) patch.text_content = input.textContent;
    if (input.isPreviewFree !== undefined) patch.is_preview_free = input.isPreviewFree;
    if (input.isUnavailable !== undefined) patch.is_unavailable = input.isUnavailable;
    if (input.unavailableReason !== undefined) {
      patch.unavailable_reason = input.unavailableReason.trim() || null;
    }

    const { data, error } = await supabase
      .from('lessons')
      .update(patch)
      .eq('id', lessonId)
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao atualizar aula: ${error.message}`);
    }

    const row = data as {
      id: string;
      module_id: string;
      course_id: string;
      title: string;
      summary: string;
      sort_order: number;
      content_type: LessonContentType;
      duration_minutes: number;
      video_url?: string | null;
      text_content?: string | null;
      is_preview_free: boolean;
      is_unavailable: boolean;
      unavailable_reason?: string | null;
    };

    return {
      id: row.id,
      moduleId: row.module_id,
      courseId: row.course_id,
      title: row.title,
      summary: row.summary,
      order: row.sort_order,
      contentType: row.content_type,
      durationMinutes: row.duration_minutes,
      videoUrl: row.video_url ?? undefined,
      textContent: row.text_content ?? undefined,
      isPreviewFree: row.is_preview_free,
      isUnavailable: row.is_unavailable,
      unavailableReason: row.unavailable_reason ?? undefined,
      materials: [],
    };
  }

  async reorderLessons(moduleId: string, orderedLessonIds: string[]): Promise<Lesson[]> {
    const supabase = getSupabaseClient();
    for (let i = 0; i < orderedLessonIds.length; i += 1) {
      const { error } = await supabase
        .from('lessons')
        .update({ sort_order: i + 1 })
        .eq('id', orderedLessonIds[i])
        .eq('module_id', moduleId);

      if (error) {
        throw new Error(`Erro ao reordenar aulas: ${error.message}`);
      }
    }

    const { data: rows } = await supabase
      .from('lessons')
      .select('*')
      .eq('module_id', moduleId)
      .order('sort_order');

    return (
      (rows ?? []) as Array<{
        id: string;
        module_id: string;
        course_id: string;
        title: string;
        summary: string;
        sort_order: number;
        content_type: LessonContentType;
        duration_minutes: number;
        video_url?: string | null;
        text_content?: string | null;
        is_preview_free: boolean;
        is_unavailable: boolean;
        unavailable_reason?: string | null;
      }>
    ).map((l) => ({
      id: l.id,
      moduleId: l.module_id,
      courseId: l.course_id,
      title: l.title,
      summary: l.summary,
      order: l.sort_order,
      contentType: l.content_type,
      durationMinutes: l.duration_minutes,
      videoUrl: l.video_url ?? undefined,
      textContent: l.text_content ?? undefined,
      isPreviewFree: l.is_preview_free,
      isUnavailable: l.is_unavailable,
      unavailableReason: l.unavailable_reason ?? undefined,
      materials: [],
    }));
  }

  async deleteLesson(lessonId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('lessons').delete().eq('id', lessonId);
    if (error) {
      throw new Error(`Erro ao excluir aula: ${error.message}`);
    }
  }

  async listCategories(): Promise<CategoryListItem[]> {
    const supabase = getSupabaseClient();
    const [{ data: cats, error }, { data: courses }] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('courses').select('category_id, status'),
    ]);

    if (error) {
      throw new Error(`Erro ao carregar categorias: ${error.message}`);
    }

    return (
      (cats ?? []) as Array<{
        id: string;
        name: string;
        slug: string;
        description: string;
        icon_name: string;
        sort_order: number;
        is_active: boolean;
      }>
    ).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      iconName: c.icon_name,
      order: c.sort_order,
      isActive: c.is_active,
      publishedCoursesCount: ((courses ?? []) as Array<{ category_id: string; status: string }>).filter(
        (course) => course.category_id === c.id && course.status === 'published',
      ).length,
    }));
  }

  async getCategoryBySlug(slug: string): Promise<Category | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao buscar categoria: ${error.message}`);
    }

    if (!data) return null;
    const c = data as {
      id: string;
      name: string;
      slug: string;
      description: string;
      icon_name: string;
      sort_order: number;
      is_active: boolean;
    };
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      iconName: c.icon_name,
      order: c.sort_order,
      isActive: c.is_active,
    };
  }

  async upsertCategory(input: UpsertCategoryInput): Promise<Category> {
    const supabase = getSupabaseClient();
    const id = input.id ?? `cat-${crypto.randomUUID().slice(0, 8)}`;
    const slug = slugify(input.slug || input.name) || 'categoria';

    let sortOrder = 1;
    if (input.id) {
      const { data: existing } = await supabase
        .from('categories')
        .select('sort_order')
        .eq('id', input.id)
        .maybeSingle();
      sortOrder = (existing as { sort_order?: number } | null)?.sort_order ?? 1;
    } else {
      const { count } = await supabase
        .from('categories')
        .select('id', { count: 'exact', head: true });
      sortOrder = (count ?? 0) + 1;
    }

    const { error } = await supabase.from('categories').upsert({
      id,
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      icon_name: input.iconName || 'viewColumns',
      sort_order: sortOrder,
      is_active: input.isActive,
    });

    if (error) {
      throw new Error(`Erro ao salvar categoria: ${error.message}`);
    }

    await recordAuditLog({
      action: input.id ? 'CATEGORY_UPDATED' : 'CATEGORY_CREATED',
      targetType: 'category',
      targetId: id,
      details: `Categoria "${input.name.trim()}" salva.`,
    });

    return {
      id,
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      iconName: input.iconName || 'viewColumns',
      order: sortOrder,
      isActive: input.isActive,
    };
  }

  async deleteCategory(categoryId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { count } = await supabase
      .from('courses')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', categoryId);

    if (count && count > 0) {
      throw new Error(
        'Não é possível excluir esta categoria pois existem cursos vinculados a ela.',
      );
    }

    const { error } = await supabase.from('categories').delete().eq('id', categoryId);
    if (error) {
      throw new Error(`Erro ao excluir categoria: ${error.message}`);
    }

    await recordAuditLog({
      action: 'CATEGORY_DELETED',
      targetType: 'category',
      targetId: categoryId,
      details: `Categoria ${categoryId} excluída.`,
    });
  }
}
