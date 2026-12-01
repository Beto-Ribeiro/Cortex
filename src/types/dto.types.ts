import type {
  AuthSession,
  Badge,
  BadgeCriteriaType,
  Category,
  Course,
  CourseLevel,
  CourseModule,
  CourseStatus,
  Enrollment,
  EnrollmentStatus,
  Lesson,
  LessonContentType,
  User,
  UserRole,
  UserStatus,
} from './domain.types';

export interface UserFilterInput {
  search?: string;
  role?: UserRole | 'all';
  status?: UserStatus | 'all';
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  title?: string;
  bio?: string;
  specialty?: string;
}

export interface UpdateUserProfileInput {
  name: string;
  title?: string;
  bio?: string;
  specialty?: string;
}

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  role: 'student' | 'teacher';
}

export interface RegisterUserResult {
  session: AuthSession | null;
  requiresEmailConfirmation: boolean;
}

export interface PublicTeacherProfile {
  teacher: User;
  publishedCourses: CourseSummary[];
  totalStudents: number;
  totalPublishedCourses: number;
}

export interface CourseFilterInput {
  search?: string;
  categoryId?: string;
  categorySlug?: string;
  level?: CourseLevel | 'all';
  status?: CourseStatus | 'all';
  sortBy?: 'recent' | 'title' | 'hours';
}

export interface AdminCourseFilterInput extends CourseFilterInput {
  teacherId?: string;
}

export interface CourseSummary extends Course {
  categoryName: string;
  categorySlug: string;
  teacherName: string;
  teacherTitle?: string;
  modulesCount: number;
  lessonsCount: number;
  enrolledStudentsCount: number;
}

export interface CourseDetail extends CourseSummary {
  modules: CourseModule[];
  badge?: Badge;
  teacher: User;
}

export interface UpsertCourseInput {
  title: string;
  slug?: string;
  subtitle: string;
  description: string;
  categoryId: string;
  level: CourseLevel;
  estimatedHours: number;
  thumbnailAccent: string;
  objectives: string[];
  requirements: string[];
  badgeId?: string;
}

export interface UpsertModuleInput {
  title: string;
  description?: string;
}

export interface UpsertLessonInput {
  title: string;
  summary: string;
  contentType: LessonContentType;
  durationMinutes: number;
  videoUrl?: string;
  textContent?: string;
  isPreviewFree: boolean;
  isUnavailable?: boolean;
  unavailableReason?: string;
}

export interface UpsertCategoryInput {
  id?: string;
  name: string;
  slug?: string;
  description: string;
  iconName: string;
  isActive: boolean;
}

export interface CourseProgressSummary {
  courseId: string;
  studentId: string;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
  isCompleted: boolean;
  completedLessonIds: string[];
  nextLessonId?: string;
}

export interface EnrollmentWithCourse {
  enrollment: Enrollment;
  course: CourseSummary;
  progress: CourseProgressSummary;
}

export interface EnrollmentWithStudent {
  enrollment: Enrollment;
  student: User;
  progress: CourseProgressSummary;
}

export interface EnrollmentRecord {
  enrollment: Enrollment;
  student: User;
  course: CourseSummary;
  progress: CourseProgressSummary;
}

export interface EnrollmentFilterInput {
  search?: string;
  status?: EnrollmentStatus | 'all';
  courseId?: string;
}

export interface LessonCompletionResult {
  progress: CourseProgressSummary;
  newlyUnlockedBadges: Badge[];
  courseJustCompleted: boolean;
}

export interface StudentOverallProgress {
  activeCoursesCount: number;
  completedCoursesCount: number;
  totalLessonsCompleted: number;
  estimatedHoursStudied: number;
  unlockedBadgesCount: number;
  totalBadgesCount: number;
  averageProgressPercent: number;
}

export interface TeacherDashboardMetrics {
  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  archivedCourses: number;
  totalUniqueStudents: number;
  totalEnrollments: number;
  averageCompletionRate: number;
  courseStats: Array<{
    courseId: string;
    courseTitle: string;
    status: CourseStatus;
    studentsCount: number;
    completionRate: number;
    lessonsCount: number;
  }>;
}

export interface AdminPlatformMetrics {
  totalUsers: number;
  studentsCount: number;
  teachersCount: number;
  adminsCount: number;
  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  archivedCourses: number;
  totalEnrollments: number;
  completedEnrollments: number;
  totalBadgesAwarded: number;
  pendingModerationCount: number;
}

export interface StudentBadgeStatus {
  badge: Badge;
  isUnlocked: boolean;
  awardedAt?: string;
  reason?: string;
  progressCurrent: number;
  progressTarget: number;
  progressPercent: number;
}

export interface UpsertBadgeInput {
  id?: string;
  title: string;
  description: string;
  iconName: string;
  rarity: Badge['rarity'];
  criteriaType: BadgeCriteriaType;
  criteriaCourseId?: string;
  criteriaCategoryId?: string;
  criteriaTargetCount?: number;
}

export interface FileMetadataInput {
  name: string;
  size: number;
  type: string;
  file?: File;
}

export interface FileValidationPolicy {
  maxSizeBytes: number;
  allowedExtensions: string[];
}

export interface FileValidationResult {
  isValid: boolean;
  errorMessage?: string;
}

export type CategoryListItem = Category & {
  publishedCoursesCount: number;
};

export type LessonNavigationContext = {
  course: CourseDetail;
  currentModule: CourseModule;
  currentLesson: Lesson;
  previousLesson?: Lesson;
  nextLesson?: Lesson;
};
