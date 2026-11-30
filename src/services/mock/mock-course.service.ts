import { slugify } from '@/lib/validators';
import type { CourseService } from '@/services/contracts/course.service';
import type {
  Category,
  Course,
  CourseModule,
  CourseStatus,
  Lesson,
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
import { mockStorage } from './mock-storage.adapter';

function buildCourseSummary(course: Course): CourseSummary {
  const state = mockStorage.getState();
  const category = state.categories.find((c) => c.id === course.categoryId);
  const teacher = state.users.find((u) => u.id === course.teacherId);
  const modules = state.modules.filter((m) => m.courseId === course.id);
  const lessons = state.lessons.filter((l) => l.courseId === course.id);
  const enrolledStudentsCount = state.enrollments.filter(
    (e) => e.courseId === course.id && e.status !== 'cancelled',
  ).length;

  return {
    ...course,
    categoryName: category?.name ?? 'Sem categoria',
    categorySlug: category?.slug ?? 'sem-categoria',
    teacherName: teacher?.name ?? 'Docente Cortex',
    teacherTitle: teacher?.title,
    modulesCount: modules.length,
    lessonsCount: lessons.length,
    enrolledStudentsCount,
  };
}

function buildCourseDetail(course: Course): CourseDetail {
  const state = mockStorage.getState();
  const summary = buildCourseSummary(course);
  const teacher =
    state.users.find((u) => u.id === course.teacherId) ??
    state.users.find((u) => u.role === 'teacher')!;

  const modules = state.modules
    .filter((m) => m.courseId === course.id)
    .sort((a, b) => a.order - b.order)
    .map((mod) => ({
      ...mod,
      lessons: state.lessons
        .filter((l) => l.moduleId === mod.id)
        .sort((a, b) => a.order - b.order)
        .map((l) => ({ ...l, materials: [...l.materials] })),
    }));

  const badge = course.badgeId
    ? state.badges.find((b) => b.id === course.badgeId)
    : state.badges.find(
        (b) => b.criteriaType === 'course_completion' && b.criteriaCourseId === course.id,
      );

  return {
    ...summary,
    modules,
    badge,
    teacher,
  };
}

function applyCourseFilters(
  courses: CourseSummary[],
  filter?: CourseFilterInput,
): CourseSummary[] {
  let result = [...courses];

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

  switch (filter?.sortBy) {
    case 'title':
      result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
      break;
    case 'hours':
      result.sort((a, b) => b.estimatedHours - a.estimatedHours);
      break;
    default:
      result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      break;
  }

  return result;
}

export class MockCourseService implements CourseService {
  async listPublicCourses(filter?: CourseFilterInput): Promise<CourseSummary[]> {
    await mockStorage.simulateNetwork();
    const published = mockStorage
      .getState()
      .courses.filter((c) => c.status === 'published')
      .map(buildCourseSummary);

    return applyCourseFilters(published, filter);
  }

  async listAllCoursesForAdmin(filter?: AdminCourseFilterInput): Promise<CourseSummary[]> {
    await mockStorage.simulateNetwork();
    let list = mockStorage.getState().courses.map(buildCourseSummary);
    if (filter?.teacherId && filter.teacherId !== 'all') {
      list = list.filter((c) => c.teacherId === filter.teacherId);
    }
    return applyCourseFilters(list, filter);
  }

  async listTeacherCourses(
    teacherId: string,
    filter?: CourseFilterInput,
  ): Promise<CourseSummary[]> {
    await mockStorage.simulateNetwork();
    const list = mockStorage
      .getState()
      .courses.filter((c) => c.teacherId === teacherId)
      .map(buildCourseSummary);

    return applyCourseFilters(list, filter);
  }

  async getCourseBySlug(
    slug: string,
    viewerRole?: UserRole,
    viewerId?: string,
  ): Promise<CourseDetail | null> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const course = state.courses.find((c) => c.slug === slug);
    if (!course) return null;

    const isOwnerTeacher = viewerRole === 'teacher' && viewerId === course.teacherId;
    const isAdmin = viewerRole === 'admin';
    const isEnrolledStudent =
      viewerRole === 'student' &&
      Boolean(
        viewerId &&
          state.enrollments.some(
            (e) => e.courseId === course.id && e.studentId === viewerId && e.status !== 'cancelled',
          ),
      );

    if (course.status === 'draft' && !isOwnerTeacher && !isAdmin) {
      return null;
    }

    if (course.status === 'archived' && !isOwnerTeacher && !isAdmin && !isEnrolledStudent) {
      return null;
    }

    return buildCourseDetail(course);
  }

  async getCourseById(courseId: string): Promise<CourseDetail | null> {
    await mockStorage.simulateNetwork();
    const course = mockStorage.getState().courses.find((c) => c.id === courseId);
    return course ? buildCourseDetail(course) : null;
  }

  async createCourse(teacherId: string, input: UpsertCourseInput): Promise<CourseDetail> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const now = new Date().toISOString();
    const baseSlug = slugify(input.slug || input.title) || `curso-${Date.now()}`;
    const uniqueSlug = state.courses.some((c) => c.slug === baseSlug)
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 5)}`
      : baseSlug;

    const course: Course = {
      id: mockStorage.generateId('course'),
      slug: uniqueSlug,
      title: input.title.trim(),
      subtitle: input.subtitle.trim(),
      description: input.description.trim(),
      categoryId: input.categoryId,
      teacherId,
      level: input.level,
      status: 'draft',
      estimatedHours: input.estimatedHours,
      thumbnailAccent: input.thumbnailAccent || 'purple',
      objectives: input.objectives.filter((o) => o.trim().length > 0),
      requirements: input.requirements.filter((r) => r.trim().length > 0),
      badgeId: input.badgeId || undefined,
      createdAt: now,
      updatedAt: now,
    };

    state.courses.unshift(course);
    const teacher = state.users.find((u) => u.id === teacherId);
    mockStorage.appendLog({
      actorId: teacherId,
      actorName: teacher?.name ?? 'Professor Demo',
      actorRole: teacher?.role ?? 'teacher',
      action: 'COURSE_CREATED',
      targetType: 'course',
      targetId: course.id,
      details: `Curso "${course.title}" criado em modo rascunho.`,
    });
    mockStorage.commit();
    return buildCourseDetail(course);
  }

  async updateCourse(courseId: string, input: Partial<UpsertCourseInput>): Promise<CourseDetail> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const course = state.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Curso não encontrado.');

    if (input.title !== undefined) course.title = input.title.trim();
    if (input.slug !== undefined && input.slug.trim()) {
      course.slug = slugify(input.slug);
    }
    if (input.subtitle !== undefined) course.subtitle = input.subtitle.trim();
    if (input.description !== undefined) course.description = input.description.trim();
    if (input.categoryId !== undefined) course.categoryId = input.categoryId;
    if (input.level !== undefined) course.level = input.level;
    if (input.estimatedHours !== undefined) course.estimatedHours = input.estimatedHours;
    if (input.thumbnailAccent !== undefined) course.thumbnailAccent = input.thumbnailAccent;
    if (input.objectives !== undefined) {
      course.objectives = input.objectives.filter((o) => o.trim().length > 0);
    }
    if (input.requirements !== undefined) {
      course.requirements = input.requirements.filter((r) => r.trim().length > 0);
    }
    if (input.badgeId !== undefined) course.badgeId = input.badgeId || undefined;
    course.updatedAt = new Date().toISOString();

    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? course.teacherId,
      actorName: 'Autor / Admin Demo',
      actorRole: state.session?.role ?? 'teacher',
      action: 'COURSE_UPDATED',
      targetType: 'course',
      targetId: course.id,
      details: `Metadados do curso "${course.title}" atualizados.`,
    });
    mockStorage.commit();
    return buildCourseDetail(course);
  }

  async updateCourseStatus(
    courseId: string,
    status: CourseStatus,
    moderationNote?: string,
  ): Promise<CourseDetail> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const course = state.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Curso não encontrado.');

    if (status === 'published') {
      const lessonsCount = state.lessons.filter((l) => l.courseId === courseId).length;
      if (lessonsCount === 0) {
        throw new Error(
          'Não é possível publicar um curso sem aulas. Adicione pelo menos um módulo e uma aula primeiro.',
        );
      }
    }

    course.status = status;
    if (moderationNote !== undefined) {
      course.moderationNote = moderationNote.trim() || undefined;
    }
    course.updatedAt = new Date().toISOString();

    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Usuário Demo',
      actorRole: state.session?.role ?? 'teacher',
      action: 'COURSE_STATUS_CHANGED',
      targetType: 'course',
      targetId: course.id,
      details: `Status do curso "${course.title}" alterado para ${status}.`,
    });
    mockStorage.commit();
    return buildCourseDetail(course);
  }

  async deleteCourse(courseId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const idx = state.courses.findIndex((c) => c.id === courseId);
    if (idx === -1) throw new Error('Curso não encontrado.');

    const [removed] = state.courses.splice(idx, 1);
    state.modules = state.modules.filter((m) => m.courseId !== courseId);
    state.lessons = state.lessons.filter((l) => l.courseId !== courseId);
    state.enrollments = state.enrollments.filter((e) => e.courseId !== courseId);
    state.lessonProgress = state.lessonProgress.filter((lp) => lp.courseId !== courseId);

    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Usuário Demo',
      actorRole: state.session?.role ?? 'admin',
      action: 'COURSE_DELETED',
      targetType: 'course',
      targetId: courseId,
      details: `Curso "${removed.title}" excluído no modo demonstração.`,
    });
    mockStorage.commit();
  }

  async createModule(courseId: string, input: UpsertModuleInput): Promise<CourseModule> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const existing = state.modules.filter((m) => m.courseId === courseId);
    const mod: CourseModule = {
      id: mockStorage.generateId('mod'),
      courseId,
      title: input.title.trim(),
      description: input.description?.trim(),
      order: existing.length + 1,
      lessons: [],
    };
    state.modules.push(mod);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Professor Demo',
      actorRole: state.session?.role ?? 'teacher',
      action: 'MODULE_CREATED',
      targetType: 'module',
      targetId: mod.id,
      details: `Módulo "${mod.title}" adicionado ao curso.`,
    });
    mockStorage.commit();
    return { ...mod };
  }

  async updateModule(moduleId: string, input: UpsertModuleInput): Promise<CourseModule> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const mod = state.modules.find((m) => m.id === moduleId);
    if (!mod) throw new Error('Módulo não encontrado.');
    mod.title = input.title.trim();
    mod.description = input.description?.trim();
    mockStorage.commit();
    return { ...mod };
  }

  async reorderModules(courseId: string, orderedModuleIds: string[]): Promise<CourseModule[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    orderedModuleIds.forEach((modId, index) => {
      const mod = state.modules.find((m) => m.id === modId && m.courseId === courseId);
      if (mod) {
        mod.order = index + 1;
      }
    });
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Professor Demo',
      actorRole: state.session?.role ?? 'teacher',
      action: 'MODULES_REORDERED',
      targetType: 'course',
      targetId: courseId,
      details: 'Ordem dos módulos atualizada na estrutura curricular.',
    });
    mockStorage.commit();
    return state.modules
      .filter((m) => m.courseId === courseId)
      .sort((a, b) => a.order - b.order);
  }

  async deleteModule(moduleId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    state.modules = state.modules.filter((m) => m.id !== moduleId);
    state.lessons = state.lessons.filter((l) => l.moduleId !== moduleId);
    mockStorage.commit();
  }

  async createLesson(moduleId: string, input: UpsertLessonInput): Promise<Lesson> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const mod = state.modules.find((m) => m.id === moduleId);
    if (!mod) throw new Error('Módulo não encontrado.');

    const existing = state.lessons.filter((l) => l.moduleId === moduleId);
    const lesson: Lesson = {
      id: mockStorage.generateId('les'),
      moduleId,
      courseId: mod.courseId,
      title: input.title.trim(),
      summary: input.summary.trim(),
      order: existing.length + 1,
      contentType: input.contentType,
      durationMinutes: input.durationMinutes,
      videoUrl: input.videoUrl?.trim() || undefined,
      textContent: input.textContent?.trim() || undefined,
      isPreviewFree: input.isPreviewFree,
      isUnavailable: input.isUnavailable,
      unavailableReason: input.unavailableReason,
      materials: [],
    };
    state.lessons.push(lesson);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Professor Demo',
      actorRole: state.session?.role ?? 'teacher',
      action: 'LESSON_CREATED',
      targetType: 'lesson',
      targetId: lesson.id,
      details: `Aula "${lesson.title}" (${lesson.contentType}) criada.`,
    });
    mockStorage.commit();
    return { ...lesson };
  }

  async updateLesson(lessonId: string, input: Partial<UpsertLessonInput>): Promise<Lesson> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const lesson = state.lessons.find((l) => l.id === lessonId);
    if (!lesson) throw new Error('Aula não encontrada.');

    if (input.title !== undefined) lesson.title = input.title.trim();
    if (input.summary !== undefined) lesson.summary = input.summary.trim();
    if (input.contentType !== undefined) lesson.contentType = input.contentType;
    if (input.durationMinutes !== undefined) lesson.durationMinutes = input.durationMinutes;
    if (input.videoUrl !== undefined) lesson.videoUrl = input.videoUrl.trim() || undefined;
    if (input.textContent !== undefined) lesson.textContent = input.textContent;
    if (input.isPreviewFree !== undefined) lesson.isPreviewFree = input.isPreviewFree;
    if (input.isUnavailable !== undefined) lesson.isUnavailable = input.isUnavailable;
    if (input.unavailableReason !== undefined) {
      lesson.unavailableReason = input.unavailableReason.trim() || undefined;
    }

    mockStorage.commit();
    return { ...lesson, materials: [...lesson.materials] };
  }

  async reorderLessons(moduleId: string, orderedLessonIds: string[]): Promise<Lesson[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    orderedLessonIds.forEach((lessonId, index) => {
      const lesson = state.lessons.find((l) => l.id === lessonId && l.moduleId === moduleId);
      if (lesson) {
        lesson.order = index + 1;
      }
    });
    mockStorage.commit();
    return state.lessons
      .filter((l) => l.moduleId === moduleId)
      .sort((a, b) => a.order - b.order);
  }

  async deleteLesson(lessonId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    state.lessons = state.lessons.filter((l) => l.id !== lessonId);
    state.lessonProgress = state.lessonProgress.filter((lp) => lp.lessonId !== lessonId);
    mockStorage.commit();
  }

  async listCategories(): Promise<CategoryListItem[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    return [...state.categories]
      .sort((a, b) => a.order - b.order)
      .map((cat) => ({
        ...cat,
        publishedCoursesCount: state.courses.filter(
          (c) => c.categoryId === cat.id && c.status === 'published',
        ).length,
      }));
  }

  async getCategoryBySlug(slug: string): Promise<Category | null> {
    await mockStorage.simulateNetwork();
    return mockStorage.getState().categories.find((c) => c.slug === slug) ?? null;
  }

  async upsertCategory(input: UpsertCategoryInput): Promise<Category> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const computedSlug = slugify(input.slug || input.name) || 'categoria';

    if (input.id) {
      const existing = state.categories.find((c) => c.id === input.id);
      if (!existing) throw new Error('Categoria não encontrada.');
      existing.name = input.name.trim();
      existing.slug = computedSlug;
      existing.description = input.description.trim();
      existing.iconName = input.iconName || existing.iconName;
      existing.isActive = input.isActive;
      mockStorage.commit();
      return { ...existing };
    }

    const category: Category = {
      id: mockStorage.generateId('cat'),
      name: input.name.trim(),
      slug: computedSlug,
      description: input.description.trim(),
      iconName: input.iconName || 'wrench',
      order: state.categories.length + 1,
      isActive: input.isActive,
    };
    state.categories.push(category);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'CATEGORY_CREATED',
      targetType: 'category',
      targetId: category.id,
      details: `Categoria "${category.name}" criada.`,
    });
    mockStorage.commit();
    return { ...category };
  }

  async deleteCategory(categoryId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const hasLinkedCourses = state.courses.some((c) => c.categoryId === categoryId);
    if (hasLinkedCourses) {
      throw new Error(
        'Não é possível excluir uma categoria que possui cursos vinculados. Reatribua os cursos antes.',
      );
    }
    state.categories = state.categories.filter((c) => c.id !== categoryId);
    mockStorage.commit();
  }
}
