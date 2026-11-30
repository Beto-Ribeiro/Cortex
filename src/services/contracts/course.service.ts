import type { Category, CourseModule, CourseStatus, Lesson, UserRole } from '@/types/domain.types';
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

/**
 * Contrato de catalogo, cursos, modulos, aulas e categorias.
 * Etapa 1: implementado por MockCourseService.
 * PLANEJADO PARA A ETAPA 2: sera implementado por SupabaseCourseService.
 */
export interface CourseService {
  listPublicCourses(filter?: CourseFilterInput): Promise<CourseSummary[]>;
  listAllCoursesForAdmin(filter?: AdminCourseFilterInput): Promise<CourseSummary[]>;
  listTeacherCourses(teacherId: string, filter?: CourseFilterInput): Promise<CourseSummary[]>;
  getCourseBySlug(slug: string, viewerRole?: UserRole, viewerId?: string): Promise<CourseDetail | null>;
  getCourseById(courseId: string): Promise<CourseDetail | null>;
  createCourse(teacherId: string, input: UpsertCourseInput): Promise<CourseDetail>;
  updateCourse(courseId: string, input: Partial<UpsertCourseInput>): Promise<CourseDetail>;
  updateCourseStatus(courseId: string, status: CourseStatus, moderationNote?: string): Promise<CourseDetail>;
  deleteCourse(courseId: string): Promise<void>;
  createModule(courseId: string, input: UpsertModuleInput): Promise<CourseModule>;
  updateModule(moduleId: string, input: UpsertModuleInput): Promise<CourseModule>;
  reorderModules(courseId: string, orderedModuleIds: string[]): Promise<CourseModule[]>;
  deleteModule(moduleId: string): Promise<void>;
  createLesson(moduleId: string, input: UpsertLessonInput): Promise<Lesson>;
  updateLesson(lessonId: string, input: Partial<UpsertLessonInput>): Promise<Lesson>;
  reorderLessons(moduleId: string, orderedLessonIds: string[]): Promise<Lesson[]>;
  deleteLesson(lessonId: string): Promise<void>;
  listCategories(): Promise<CategoryListItem[]>;
  getCategoryBySlug(slug: string): Promise<Category | null>;
  upsertCategory(input: UpsertCategoryInput): Promise<Category>;
  deleteCategory(categoryId: string): Promise<void>;
}
