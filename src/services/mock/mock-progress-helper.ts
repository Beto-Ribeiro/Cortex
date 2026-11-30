import type {
  Badge,
  Course,
  Enrollment,
  UserBadge,
} from '@/types/domain.types';
import type { CourseProgressSummary, CourseSummary } from '@/types/dto.types';
import { mockStorage } from './mock-storage.adapter';

export function buildCourseSummaryFromState(course: Course): CourseSummary {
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
    categoryName: category?.name ?? 'Geral',
    categorySlug: category?.slug ?? 'geral',
    teacherName: teacher?.name ?? 'Docente Cortex',
    teacherTitle: teacher?.title,
    modulesCount: modules.length,
    lessonsCount: lessons.length,
    enrolledStudentsCount,
  };
}

export function computeCourseProgress(studentId: string, courseId: string): CourseProgressSummary {
  const state = mockStorage.getState();
  const courseModules = state.modules
    .filter((m) => m.courseId === courseId)
    .sort((a, b) => a.order - b.order);

  const orderedLessons = courseModules.flatMap((mod) =>
    state.lessons
      .filter((l) => l.moduleId === mod.id)
      .sort((a, b) => a.order - b.order),
  );

  const completedSet = new Set(
    state.lessonProgress
      .filter((lp) => lp.studentId === studentId && lp.courseId === courseId && lp.isCompleted)
      .map((lp) => lp.lessonId),
  );

  const completedLessonIds = orderedLessons
    .filter((l) => completedSet.has(l.id))
    .map((l) => l.id);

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

export function evaluateStudentBadgesInState(
  studentId: string,
  context: { courseId?: string; lessonId?: string },
): Badge[] {
  const state = mockStorage.getState();
  const existingBadgeIds = new Set(
    state.userBadges.filter((ub) => ub.userId === studentId).map((ub) => ub.badgeId),
  );

  const completedLessonsCount = state.lessonProgress.filter(
    (lp) => lp.studentId === studentId && lp.isCompleted,
  ).length;

  const completedCourseIds = new Set(
    state.enrollments
      .filter((e) => e.studentId === studentId && e.status === 'completed')
      .map((e) => e.courseId),
  );

  if (context.courseId) {
    const summary = computeCourseProgress(studentId, context.courseId);
    if (summary.isCompleted) {
      completedCourseIds.add(context.courseId);
    }
  }

  const newlyUnlocked: Badge[] = [];
  const student = state.users.find((u) => u.id === studentId);

  for (const badge of state.badges) {
    if (existingBadgeIds.has(badge.id)) continue;

    let shouldUnlock = false;
    let reason = badge.description;

    switch (badge.criteriaType) {
      case 'first_lesson':
        shouldUnlock = completedLessonsCount >= (badge.criteriaTargetCount ?? 1);
        reason = 'Concluiu sua primeira aula na plataforma Cortex.';
        break;
      case 'course_completion':
        shouldUnlock = Boolean(
          badge.criteriaCourseId && completedCourseIds.has(badge.criteriaCourseId),
        );
        reason = `Concluiu 100% do curso vinculado ao badge "${badge.title}".`;
        break;
      case 'courses_count':
        shouldUnlock = completedCourseIds.size >= (badge.criteriaTargetCount ?? 1);
        reason = `Atingiu a marca de ${completedCourseIds.size} curso(s) concluído(s).`;
        break;
      case 'category_mastery': {
        if (badge.criteriaCategoryId) {
          const coursesInCategory = state.courses.filter(
            (c) => c.categoryId === badge.criteriaCategoryId && c.status === 'published',
          );
          shouldUnlock =
            coursesInCategory.length > 0 &&
            coursesInCategory.every((c) => completedCourseIds.has(c.id));
        }
        break;
      }
      case 'manual':
        shouldUnlock = false;
        break;
    }

    if (shouldUnlock) {
      const userBadge: UserBadge = {
        id: mockStorage.generateId('ub'),
        userId: studentId,
        badgeId: badge.id,
        awardedAt: new Date().toISOString(),
        reason,
      };
      state.userBadges.push(userBadge);
      newlyUnlocked.push(badge);
      mockStorage.appendLog({
        actorId: studentId,
        actorName: student?.name ?? 'Aluno Demo',
        actorRole: 'student',
        action: 'BADGE_UNLOCKED_SIMULATED',
        targetType: 'badge',
        targetId: badge.id,
        details: `Badge simulado "${badge.title}" conquistado por ${student?.name ?? studentId}.`,
      });
    }
  }

  return newlyUnlocked;
}

export function syncEnrollmentCompletion(enrollment: Enrollment): void {
  const progress = computeCourseProgress(enrollment.studentId, enrollment.courseId);
  if (progress.isCompleted && enrollment.status !== 'cancelled') {
    enrollment.status = 'completed';
    enrollment.completedAt = enrollment.completedAt ?? new Date().toISOString();
  } else if (!progress.isCompleted && enrollment.status === 'completed') {
    enrollment.status = 'active';
    enrollment.completedAt = undefined;
  }
}
