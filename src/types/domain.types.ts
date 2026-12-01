export type UserRole = 'student' | 'teacher' | 'admin';

export type UserStatus = 'active' | 'suspended';

export type CourseStatus = 'draft' | 'published' | 'archived';

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';

export type LessonContentType = 'video' | 'text' | 'file' | 'mixed';

export type EnrollmentStatus = 'active' | 'completed' | 'cancelled';

export type BadgeCriteriaType =
  | 'course_completion'
  | 'courses_count'
  | 'first_lesson'
  | 'category_mastery'
  | 'manual';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  title?: string;
  bio?: string;
  avatarLabel: string;
  specialty?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  order: number;
  isActive: boolean;
}

export interface CourseMaterial {
  id: string;
  lessonId: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storagePath?: string;
  downloadUrl?: string;
  createdAt: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  courseId: string;
  title: string;
  summary: string;
  order: number;
  contentType: LessonContentType;
  durationMinutes: number;
  videoUrl?: string;
  textContent?: string;
  isPreviewFree: boolean;
  isUnavailable?: boolean;
  unavailableReason?: string;
  materials: CourseMaterial[];
}

export interface CourseModule {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  order: number;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  categoryId: string;
  teacherId: string;
  level: CourseLevel;
  status: CourseStatus;
  estimatedHours: number;
  thumbnailAccent: string;
  objectives: string[];
  requirements: string[];
  badgeId?: string;
  moderationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt?: string;
  lastAccessedLessonId?: string;
  lastAccessedAt?: string;
}

export interface LessonProgress {
  id: string;
  studentId: string;
  courseId: string;
  lessonId: string;
  isCompleted: boolean;
  completedAt?: string;
  updatedAt: string;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  iconName: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  criteriaType: BadgeCriteriaType;
  criteriaCourseId?: string;
  criteriaCategoryId?: string;
  criteriaTargetCount?: number;
  createdAt: string;
}

export interface UserBadge {
  id: string;
  userId: string;
  badgeId: string;
  awardedAt: string;
  reason: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType:
    | 'auth'
    | 'user'
    | 'course'
    | 'module'
    | 'lesson'
    | 'enrollment'
    | 'badge'
    | 'category'
    | 'settings';
  targetId?: string;
  details: string;
}

export interface PlatformSettings {
  platformName: string;
  allowSelfRegistration: boolean;
  requireModerationBeforePublish: boolean;
  openEnrollments: boolean;
  maintenanceBannerMessage: string;
  isMaintenanceBannerEnabled: boolean;
}

export interface AuthSession {
  activeUserId: string;
  email: string;
  role: UserRole;
  startedAt: string;
}

export interface UploadedFileAsset {
  id: string;
  storagePath: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
  uploadedAt: string;
}
