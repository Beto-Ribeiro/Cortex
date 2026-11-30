import { getSupabaseClient } from '@/lib/supabase';
import { slugify } from '@/lib/validators';
import type { CourseService } from '@/services/contracts/course.service';
import { MockCourseService } from '@/services/mock/mock-course.service';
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
import {
  isSchemaMissingError,
  markSchemaMissingNotice,
  resolveFallbackUserId,
} from './supabase-fallback';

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

export class SupabaseCourseService implements CourseService {
  private fallback = new MockCourseService();

  private async hydrateSummaries(rows: CourseRow[]): Promise<CourseSummary[]> {
    const supabase = getSupabaseClient();
    const [{ data: cats }, { data: teachers }, { data: mods }, { data: lessons }, { data: enrs }] =
      await Promise.all([
        supabase.from('categories').select('id, name, slug'),
        supabase.from('profiles').select('id, name, title'),
        supabase.from('modules').select('id, course_id'),
        supabase.from('lessons').select('id, course_id'),
        supabase.from('enrollments').select('id, course_id, status'),
      ]);

    const catMap = new Map(
      ((cats ?? []) as Array<{ id: string; name: string; slug: string }>).map((c) => [c.id, c]),
    );
    const teacherMap = new Map(
      ((teachers ?? []) as Array<{ id: string; name: string; title?: string }>).map((t) => [
        t.id,
        t,
      ]),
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
        modulesCount: (mods ?? []).filter((m: { course_id: string }) => m.course_id === row.id)
          .length,
        lessonsCount: (lessons ?? []).filter((l: { course_id: string }) => l.course_id === row.id)
          .length,
        enrolledStudentsCount: (enrs ?? []).filter(
          (e: { course_id: string; status: string }) =>
            e.course_id === row.id && e.status !== 'cancelled',
        ).length,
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listPublicCourses(filter);
      }
      throw new Error(error.message);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listAllCoursesForAdmin(filter);
      }
      throw new Error(error.message);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listTeacherCourses(await resolveFallbackUserId(teacherId), filter);
      }
      throw new Error(error.message);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getCourseBySlug(slug, viewerRole, viewerId);
      }
      throw new Error(error.message);
    }

    if (!data) return null;
    return this.getCourseById((data as CourseRow).id);
  }

  async getCourseById(courseId: string): Promise<CourseDetail | null> {
    const supabase = getSupabaseClient();
    const { data: courseRow, error } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getCourseById(courseId);
      }
      throw new Error(error.message);
    }

    if (!courseRow) return null;
    const row = courseRow as CourseRow;
    const [summary] = await this.hydrateSummaries([row]);

    const [{ data: mods }, { data: lessons }, { data: teacherRow }, { data: badgeRow }] =
      await Promise.all([
        supabase.from('modules').select('*').eq('course_id', courseId).order('sort_order'),
        supabase.from('lessons').select('*').eq('course_id', courseId).order('sort_order'),
        supabase.from('profiles').select('*').eq('id', row.teacher_id).maybeSingle(),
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
              preview_url?: string | null;
              created_at: string;
            }>
          )
            .filter((mat) => mat.lesson_id === l.id)
            .map((mat) => ({
              id: mat.id,
              lessonId: mat.lesson_id,
              title: mat.title,
              filename: mat.filename,
              mimeType: mat.mime_type,
              sizeBytes: mat.size_bytes,
              previewUrl: mat.preview_url ?? undefined,
              isSimulated: true as const,
              createdAt: mat.created_at,
            })),
        })),
    }));

    const t = teacherRow as {
      id: string;
      name: string;
      email: string;
      role: UserRole;
      status: 'active' | 'suspended';
      title?: string | null;
      bio?: string | null;
      avatar_label: string;
      specialty?: string | null;
      created_at: string;
      updated_at: string;
    } | null;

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
            email: t.email,
            role: t.role,
            status: t.status,
            title: t.title ?? undefined,
            bio: t.bio ?? undefined,
            avatarLabel: t.avatar_label,
            specialty: t.specialty ?? undefined,
            createdAt: t.created_at,
            updatedAt: t.updated_at,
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
    const slug = `${slugify(input.slug || input.title) || 'curso'}-${id.slice(-4)}`;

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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.createCourse(await resolveFallbackUserId(teacherId), input);
      }
      throw new Error(error.message);
    }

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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateCourse(courseId, input);
      }
      throw new Error(error.message);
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
    const { error } = await supabase
      .from('courses')
      .update({
        status,
        moderation_note: moderationNote ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', courseId);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateCourseStatus(courseId, status, moderationNote);
      }
      throw new Error(error.message);
    }

    const detail = await this.getCourseById(courseId);
    if (!detail) throw new Error('Curso não encontrado.');
    return detail;
  }

  async deleteCourse(courseId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('courses').delete().eq('id', courseId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.deleteCourse(courseId);
      }
      throw new Error(error.message);
    }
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.createModule(courseId, input);
      }
      throw new Error(error.message);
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateModule(moduleId, input);
      }
      throw new Error(error.message);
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

      if (error && isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.reorderModules(courseId, orderedModuleIds);
      }
    }

    const detail = await this.getCourseById(courseId);
    return detail?.modules ?? [];
  }

  async deleteModule(moduleId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('modules').delete().eq('id', moduleId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.deleteModule(moduleId);
      }
      throw new Error(error.message);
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
      if (isSchemaMissingError(modErr)) {
        markSchemaMissingNotice(modErr);
        return this.fallback.createLesson(moduleId, input);
      }
      throw new Error(modErr.message);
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
      unavailable_reason: input.unavailableReason ?? null,
    });

    if (error) throw new Error(error.message);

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
      unavailableReason: input.unavailableReason,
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.updateLesson(lessonId, input);
      }
      throw new Error(error.message);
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

      if (error && isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.reorderLessons(moduleId, orderedLessonIds);
      }
    }
    return [];
  }

  async deleteLesson(lessonId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('lessons').delete().eq('id', lessonId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.deleteLesson(lessonId);
      }
      throw new Error(error.message);
    }
  }

  async listCategories(): Promise<CategoryListItem[]> {
    const supabase = getSupabaseClient();
    const [{ data: cats, error }, { data: courses }] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('courses').select('category_id, status'),
    ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listCategories();
      }
      throw new Error(error.message);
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
      publishedCoursesCount: (courses ?? []).filter(
        (course: { category_id: string; status: string }) =>
          course.category_id === c.id && course.status === 'published',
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
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getCategoryBySlug(slug);
      }
      throw new Error(error.message);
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

    const { error } = await supabase.from('categories').upsert({
      id,
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      icon_name: input.iconName || 'viewColumns',
      is_active: input.isActive,
    });

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.upsertCategory(input);
      }
      throw new Error(error.message);
    }

    return {
      id,
      name: input.name.trim(),
      slug,
      description: input.description.trim(),
      iconName: input.iconName || 'viewColumns',
      order: 1,
      isActive: input.isActive,
    };
  }

  async deleteCategory(categoryId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('categories').delete().eq('id', categoryId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.deleteCategory(categoryId);
      }
      throw new Error(error.message);
    }
  }
}
