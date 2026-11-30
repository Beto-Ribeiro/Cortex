import type { ProgressService } from '@/services/contracts/progress.service';
import type {
  AdminPlatformMetrics,
  CourseProgressSummary,
  LessonCompletionResult,
  StudentOverallProgress,
  TeacherDashboardMetrics,
} from '@/types/dto.types';
import {
  computeCourseProgress,
  evaluateStudentBadgesInState,
  syncEnrollmentCompletion,
} from './mock-progress-helper';
import { mockStorage } from './mock-storage.adapter';

export class MockProgressService implements ProgressService {
  async getCourseProgress(studentId: string, courseId: string): Promise<CourseProgressSummary> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    return computeCourseProgress(studentId, courseId);
  }

  async getStudentOverallProgress(studentId: string): Promise<StudentOverallProgress> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    const activeEnrollments = state.enrollments.filter(
      (e) => e.studentId === studentId && e.status !== 'cancelled',
    );
    const summaries = activeEnrollments.map((e) => computeCourseProgress(studentId, e.courseId));

    const completedCoursesCount = summaries.filter((s) => s.isCompleted).length;
    const totalLessonsCompleted = state.lessonProgress.filter(
      (lp) => lp.studentId === studentId && lp.isCompleted,
    ).length;

    const completedLessonIds = new Set(
      state.lessonProgress
        .filter((lp) => lp.studentId === studentId && lp.isCompleted)
        .map((lp) => lp.lessonId),
    );
    const totalMinutes = state.lessons
      .filter((l) => completedLessonIds.has(l.id))
      .reduce((acc, l) => acc + l.durationMinutes, 0);

    const unlockedBadgesCount = state.userBadges.filter((ub) => ub.userId === studentId).length;
    const totalBadgesCount = state.badges.length;

    const averageProgressPercent =
      summaries.length === 0
        ? 0
        : Math.round(
            summaries.reduce((acc, item) => acc + item.percentage, 0) / summaries.length,
          );

    return {
      activeCoursesCount: activeEnrollments.length,
      completedCoursesCount,
      totalLessonsCompleted,
      estimatedHoursStudied: Number((totalMinutes / 60).toFixed(1)),
      unlockedBadgesCount,
      totalBadgesCount,
      averageProgressPercent,
    };
  }

  async toggleLessonCompletion(
    studentId: string,
    courseId: string,
    lessonId: string,
    isCompleted: boolean,
  ): Promise<LessonCompletionResult> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const now = new Date().toISOString();

    const existing = state.lessonProgress.find(
      (lp) => lp.studentId === studentId && lp.courseId === courseId && lp.lessonId === lessonId,
    );

    if (existing) {
      existing.isCompleted = isCompleted;
      existing.completedAt = isCompleted ? now : undefined;
      existing.updatedAt = now;
    } else {
      state.lessonProgress.push({
        id: mockStorage.generateId('lp'),
        studentId,
        courseId,
        lessonId,
        isCompleted,
        completedAt: isCompleted ? now : undefined,
        updatedAt: now,
      });
    }

    const enrollment = state.enrollments.find(
      (e) => e.studentId === studentId && e.courseId === courseId && e.status !== 'cancelled',
    );
    const wasCompletedBefore = enrollment?.status === 'completed';

    if (enrollment) {
      enrollment.lastAccessedLessonId = lessonId;
      enrollment.lastAccessedAt = now;
      syncEnrollmentCompletion(enrollment);
    }

    const progress = computeCourseProgress(studentId, courseId);
    const courseJustCompleted = !wasCompletedBefore && progress.isCompleted;

    const newlyUnlockedBadges = isCompleted
      ? evaluateStudentBadgesInState(studentId, { courseId, lessonId })
      : [];

    const student = state.users.find((u) => u.id === studentId);
    const lesson = state.lessons.find((l) => l.id === lessonId);
    mockStorage.appendLog({
      actorId: studentId,
      actorName: student?.name ?? 'Aluno Demo',
      actorRole: 'student',
      action: isCompleted ? 'LESSON_COMPLETED' : 'LESSON_UNMARKED',
      targetType: 'lesson',
      targetId: lessonId,
      details: `Aula "${lesson?.title ?? lessonId}" marcada como ${isCompleted ? 'concluída' : 'pendente'} (${progress.percentage}% do curso).`,
    });

    mockStorage.commit();
    return {
      progress,
      newlyUnlockedBadges,
      courseJustCompleted,
    };
  }

  async recordLastAccessedLesson(
    studentId: string,
    courseId: string,
    lessonId: string,
  ): Promise<void> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const state = mockStorage.getState();
    const enrollment = state.enrollments.find(
      (e) => e.studentId === studentId && e.courseId === courseId && e.status !== 'cancelled',
    );
    if (enrollment) {
      enrollment.lastAccessedLessonId = lessonId;
      enrollment.lastAccessedAt = new Date().toISOString();
      mockStorage.commit();
    }
  }

  async getTeacherMetrics(teacherId: string): Promise<TeacherDashboardMetrics> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const courses = state.courses.filter((c) => c.teacherId === teacherId);

    const courseIds = new Set(courses.map((c) => c.id));
    const enrollments = state.enrollments.filter(
      (e) => courseIds.has(e.courseId) && e.status !== 'cancelled',
    );
    const uniqueStudents = new Set(enrollments.map((e) => e.studentId));

    const courseStats = courses.map((course) => {
      const courseEnrollments = enrollments.filter((e) => e.courseId === course.id);
      const lessonsCount = state.lessons.filter((l) => l.courseId === course.id).length;
      const completionRate =
        courseEnrollments.length === 0
          ? 0
          : Math.round(
              courseEnrollments.reduce(
                (acc, e) => acc + computeCourseProgress(e.studentId, course.id).percentage,
                0,
              ) / courseEnrollments.length,
            );
      return {
        courseId: course.id,
        courseTitle: course.title,
        status: course.status,
        studentsCount: courseEnrollments.length,
        completionRate,
        lessonsCount,
      };
    });

    const averageCompletionRate =
      courseStats.length === 0
        ? 0
        : Math.round(
            courseStats.reduce((acc, s) => acc + s.completionRate, 0) / courseStats.length,
          );

    return {
      totalCourses: courses.length,
      publishedCourses: courses.filter((c) => c.status === 'published').length,
      draftCourses: courses.filter((c) => c.status === 'draft').length,
      archivedCourses: courses.filter((c) => c.status === 'archived').length,
      totalUniqueStudents: uniqueStudents.size,
      totalEnrollments: enrollments.length,
      averageCompletionRate,
      courseStats,
    };
  }

  async getAdminPlatformMetrics(): Promise<AdminPlatformMetrics> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    return {
      totalUsers: state.users.length,
      studentsCount: state.users.filter((u) => u.role === 'student').length,
      teachersCount: state.users.filter((u) => u.role === 'teacher').length,
      adminsCount: state.users.filter((u) => u.role === 'admin').length,
      totalCourses: state.courses.length,
      publishedCourses: state.courses.filter((c) => c.status === 'published').length,
      draftCourses: state.courses.filter((c) => c.status === 'draft').length,
      archivedCourses: state.courses.filter((c) => c.status === 'archived').length,
      totalEnrollments: state.enrollments.filter((e) => e.status !== 'cancelled').length,
      completedEnrollments: state.enrollments.filter((e) => e.status === 'completed').length,
      totalBadgesAwarded: state.userBadges.length,
      pendingModerationCount: state.courses.filter((c) => c.status === 'draft').length,
    };
  }
}
