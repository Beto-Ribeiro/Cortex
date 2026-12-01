import type {
  AdminPlatformMetrics,
  CourseProgressSummary,
  LessonCompletionResult,
  StudentOverallProgress,
  TeacherDashboardMetrics,
} from '@/types/dto.types';

export interface ProgressService {
  getCourseProgress(studentId: string, courseId: string): Promise<CourseProgressSummary>;
  getStudentOverallProgress(studentId: string): Promise<StudentOverallProgress>;
  toggleLessonCompletion(
    studentId: string,
    courseId: string,
    lessonId: string,
    isCompleted: boolean,
  ): Promise<LessonCompletionResult>;
  recordLastAccessedLesson(studentId: string, courseId: string, lessonId: string): Promise<void>;
  getTeacherMetrics(teacherId: string): Promise<TeacherDashboardMetrics>;
  getAdminPlatformMetrics(): Promise<AdminPlatformMetrics>;
}
