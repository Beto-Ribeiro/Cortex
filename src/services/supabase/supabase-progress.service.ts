import { getSupabaseClient } from '@/lib/supabase';
import type { ProgressService } from '@/services/contracts/progress.service';
import { MockProgressService } from '@/services/mock/mock-progress.service';
import type { CourseStatus } from '@/types/domain.types';
import type {
  AdminPlatformMetrics,
  CourseProgressSummary,
  LessonCompletionResult,
  StudentOverallProgress,
  TeacherDashboardMetrics,
} from '@/types/dto.types';
import { SupabaseBadgeService } from './supabase-badge.service';
import {
  isSchemaMissingError,
  markSchemaMissingNotice,
  resolveFallbackUserId,
} from './supabase-fallback';

export class SupabaseProgressService implements ProgressService {
  private fallback = new MockProgressService();
  private badgeService = new SupabaseBadgeService();

  async getCourseProgress(studentId: string, courseId: string): Promise<CourseProgressSummary> {
    const supabase = getSupabaseClient();
    const [{ data: mods, error }, { data: lessons }, { data: progressRows }] = await Promise.all([
      supabase.from('modules').select('id, sort_order').eq('course_id', courseId).order('sort_order'),
      supabase.from('lessons').select('id, module_id, sort_order').eq('course_id', courseId).order('sort_order'),
      supabase
        .from('lesson_progress')
        .select('lesson_id, is_completed')
        .eq('student_id', studentId)
        .eq('course_id', courseId)
        .eq('is_completed', true),
    ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getCourseProgress(await resolveFallbackUserId(studentId), courseId);
      }
      throw new Error(error.message);
    }

    const orderedLessons = ((mods ?? []) as Array<{ id: string }>).flatMap((m) =>
      ((lessons ?? []) as Array<{ id: string; module_id: string }>).filter(
        (l) => l.module_id === m.id,
      ),
    );
    const completedSet = new Set(
      ((progressRows ?? []) as Array<{ lesson_id: string }>).map((r) => r.lesson_id),
    );
    const completedLessonIds = orderedLessons.filter((l) => completedSet.has(l.id)).map((l) => l.id);
    const totalLessons = orderedLessons.length;
    const completedLessons = completedLessonIds.length;
    const percentage = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);
    const isCompleted = totalLessons > 0 && completedLessons === totalLessons;
    const nextLesson = orderedLessons.find((l) => !completedSet.has(l.id)) ?? orderedLessons[0];

    return {
      courseId,
      studentId,
      totalLessons,
      completedLessons,
      percentage,
      isCompleted,
      completedLessonIds,
      nextLessonId: nextLesson?.id,
    };
  }

  async getStudentOverallProgress(studentId: string): Promise<StudentOverallProgress> {
    const supabase = getSupabaseClient();
    const [{ data: enrs, error }, { data: lpRows }, { data: lessons }, { data: badges }, { data: userBadges }] =
      await Promise.all([
        supabase
          .from('enrollments')
          .select('course_id, status')
          .eq('student_id', studentId)
          .neq('status', 'cancelled'),
        supabase
          .from('lesson_progress')
          .select('lesson_id')
          .eq('student_id', studentId)
          .eq('is_completed', true),
        supabase.from('lessons').select('id, duration_minutes'),
        supabase.from('badges').select('id'),
        supabase.from('user_badges').select('id').eq('user_id', studentId),
      ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getStudentOverallProgress(await resolveFallbackUserId(studentId));
      }
      throw new Error(error.message);
    }

    const activeEnrollments = (enrs ?? []) as Array<{ course_id: string; status: string }>;
    const summaries = await Promise.all(
      activeEnrollments.map((e) => this.getCourseProgress(studentId, e.course_id)),
    );

    const completedSet = new Set(
      ((lpRows ?? []) as Array<{ lesson_id: string }>).map((r) => r.lesson_id),
    );
    const totalMinutes = ((lessons ?? []) as Array<{ id: string; duration_minutes: number }>)
      .filter((l) => completedSet.has(l.id))
      .reduce((acc, l) => acc + l.duration_minutes, 0);

    const averageProgressPercent =
      summaries.length === 0
        ? 0
        : Math.round(summaries.reduce((acc, s) => acc + s.percentage, 0) / summaries.length);

    return {
      activeCoursesCount: activeEnrollments.length,
      completedCoursesCount: summaries.filter((s) => s.isCompleted).length,
      totalLessonsCompleted: completedSet.size,
      estimatedHoursStudied: Number((totalMinutes / 60).toFixed(1)),
      unlockedBadgesCount: (userBadges ?? []).length,
      totalBadgesCount: (badges ?? []).length,
      averageProgressPercent,
    };
  }

  async toggleLessonCompletion(
    studentId: string,
    courseId: string,
    lessonId: string,
    isCompleted: boolean,
  ): Promise<LessonCompletionResult> {
    const supabase = getSupabaseClient();
    const now = new Date().toISOString();

    const { error } = await supabase.from('lesson_progress').upsert(
      {
        id: `lp-${studentId.slice(0, 6)}-${lessonId}`,
        student_id: studentId,
        course_id: courseId,
        lesson_id: lessonId,
        is_completed: isCompleted,
        completed_at: isCompleted ? now : null,
        updated_at: now,
      },
      { onConflict: 'student_id,lesson_id' },
    );

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.toggleLessonCompletion(
          await resolveFallbackUserId(studentId),
          courseId,
          lessonId,
          isCompleted,
        );
      }
      throw new Error(error.message);
    }

    const progress = await this.getCourseProgress(studentId, courseId);
    const nextEnrollmentStatus = progress.isCompleted ? 'completed' : 'active';

    await supabase
      .from('enrollments')
      .update({
        status: nextEnrollmentStatus,
        completed_at: progress.isCompleted ? now : null,
        last_accessed_lesson_id: lessonId,
        last_accessed_at: now,
      })
      .eq('student_id', studentId)
      .eq('course_id', courseId);

    const newlyUnlockedBadges = isCompleted
      ? await this.badgeService.evaluateAndUnlockBadges(studentId, { courseId, lessonId })
      : [];

    return {
      progress,
      newlyUnlockedBadges,
      courseJustCompleted: progress.isCompleted && isCompleted,
    };
  }

  async recordLastAccessedLesson(
    studentId: string,
    courseId: string,
    lessonId: string,
  ): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('enrollments')
      .update({
        last_accessed_lesson_id: lessonId,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('student_id', studentId)
      .eq('course_id', courseId);

    if (error && isSchemaMissingError(error)) {
      markSchemaMissingNotice(error);
      await this.fallback.recordLastAccessedLesson(
        await resolveFallbackUserId(studentId),
        courseId,
        lessonId,
      );
    }
  }

  async getTeacherMetrics(teacherId: string): Promise<TeacherDashboardMetrics> {
    const supabase = getSupabaseClient();
    const { data: courses, error } = await supabase
      .from('courses')
      .select('id, title, status')
      .eq('teacher_id', teacherId);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getTeacherMetrics(await resolveFallbackUserId(teacherId));
      }
      throw new Error(error.message);
    }

    const courseRows = (courses ?? []) as Array<{ id: string; title: string; status: CourseStatus }>;
    const courseIds = courseRows.map((c) => c.id);
    if (courseIds.length === 0) {
      return {
        totalCourses: 0,
        publishedCourses: 0,
        draftCourses: 0,
        archivedCourses: 0,
        totalUniqueStudents: 0,
        totalEnrollments: 0,
        averageCompletionRate: 0,
        courseStats: [],
      };
    }

    const [{ data: enrs }, { data: lessons }] = await Promise.all([
      supabase
        .from('enrollments')
        .select('student_id, course_id, status')
        .in('course_id', courseIds)
        .neq('status', 'cancelled'),
      supabase.from('lessons').select('id, course_id').in('course_id', courseIds),
    ]);

    const enrollmentRows = (enrs ?? []) as Array<{ student_id: string; course_id: string }>;
    const uniqueStudents = new Set(enrollmentRows.map((e) => e.student_id));

    const courseStats = await Promise.all(
      courseRows.map(async (c) => {
        const courseEnrs = enrollmentRows.filter((e) => e.course_id === c.id);
        const lessonsCount = ((lessons ?? []) as Array<{ course_id: string }>).filter(
          (l) => l.course_id === c.id,
        ).length;
        const rates = await Promise.all(
          courseEnrs.map((e) =>
            this.getCourseProgress(e.student_id, c.id).then((p) => p.percentage),
          ),
        );
        const completionRate =
          rates.length === 0 ? 0 : Math.round(rates.reduce((a, b) => a + b, 0) / rates.length);
        return {
          courseId: c.id,
          courseTitle: c.title,
          status: c.status,
          studentsCount: courseEnrs.length,
          completionRate,
          lessonsCount,
        };
      }),
    );

    const averageCompletionRate =
      courseStats.length === 0
        ? 0
        : Math.round(courseStats.reduce((a, b) => a + b.completionRate, 0) / courseStats.length);

    return {
      totalCourses: courseRows.length,
      publishedCourses: courseRows.filter((c) => c.status === 'published').length,
      draftCourses: courseRows.filter((c) => c.status === 'draft').length,
      archivedCourses: courseRows.filter((c) => c.status === 'archived').length,
      totalUniqueStudents: uniqueStudents.size,
      totalEnrollments: enrollmentRows.length,
      averageCompletionRate,
      courseStats,
    };
  }

  async getAdminPlatformMetrics(): Promise<AdminPlatformMetrics> {
    const supabase = getSupabaseClient();
    const [{ data: profiles, error }, { data: courses }, { data: enrs }, { data: userBadges }] =
      await Promise.all([
        supabase.from('profiles').select('role'),
        supabase.from('courses').select('status'),
        supabase.from('enrollments').select('status'),
        supabase.from('user_badges').select('id'),
      ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.getAdminPlatformMetrics();
      }
      throw new Error(error.message);
    }

    const pRows = (profiles ?? []) as Array<{ role: string }>;
    const cRows = (courses ?? []) as Array<{ status: string }>;
    const eRows = (enrs ?? []) as Array<{ status: string }>;

    return {
      totalUsers: pRows.length,
      studentsCount: pRows.filter((p) => p.role === 'student').length,
      teachersCount: pRows.filter((p) => p.role === 'teacher').length,
      adminsCount: pRows.filter((p) => p.role === 'admin').length,
      totalCourses: cRows.length,
      publishedCourses: cRows.filter((c) => c.status === 'published').length,
      draftCourses: cRows.filter((c) => c.status === 'draft').length,
      archivedCourses: cRows.filter((c) => c.status === 'archived').length,
      totalEnrollments: eRows.filter((e) => e.status !== 'cancelled').length,
      completedEnrollments: eRows.filter((e) => e.status === 'completed').length,
      totalBadgesAwarded: (userBadges ?? []).length,
      pendingModerationCount: cRows.filter((c) => c.status === 'draft').length,
    };
  }
}
