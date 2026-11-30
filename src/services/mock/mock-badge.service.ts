import type { BadgeService } from '@/services/contracts/badge.service';
import type { Badge, UserBadge } from '@/types/domain.types';
import type { StudentBadgeStatus, UpsertBadgeInput } from '@/types/dto.types';
import {
  computeCourseProgress,
  evaluateStudentBadgesInState,
} from './mock-progress-helper';
import { mockStorage } from './mock-storage.adapter';

export class MockBadgeService implements BadgeService {
  async listAllBadges(): Promise<Badge[]> {
    await mockStorage.simulateNetwork();
    return [...mockStorage.getState().badges];
  }

  async listStudentBadges(studentId: string): Promise<StudentBadgeStatus[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    const completedLessonsCount = state.lessonProgress.filter(
      (lp) => lp.studentId === studentId && lp.isCompleted,
    ).length;

    const completedCoursesCount = state.enrollments.filter(
      (e) => e.studentId === studentId && e.status === 'completed',
    ).length;

    return state.badges.map((badge) => {
      const unlocked = state.userBadges.find(
        (ub) => ub.userId === studentId && ub.badgeId === badge.id,
      );

      let progressCurrent = unlocked ? 1 : 0;
      let progressTarget = badge.criteriaTargetCount ?? 1;

      if (badge.criteriaType === 'first_lesson') {
        progressCurrent = Math.min(completedLessonsCount, progressTarget);
      } else if (badge.criteriaType === 'courses_count') {
        progressCurrent = Math.min(completedCoursesCount, progressTarget);
      } else if (badge.criteriaType === 'course_completion' && badge.criteriaCourseId) {
        const summary = computeCourseProgress(studentId, badge.criteriaCourseId);
        progressCurrent = summary.completedLessons;
        progressTarget = Math.max(summary.totalLessons, 1);
      }

      const progressPercent = unlocked
        ? 100
        : Math.min(100, Math.round((progressCurrent / Math.max(progressTarget, 1)) * 100));

      return {
        badge: { ...badge },
        isUnlocked: Boolean(unlocked),
        awardedAt: unlocked?.awardedAt,
        reason: unlocked?.reason,
        progressCurrent,
        progressTarget,
        progressPercent,
      };
    });
  }

  async evaluateAndUnlockBadges(
    studentId: string,
    context: { courseId?: string; lessonId?: string },
  ): Promise<Badge[]> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const unlocked = evaluateStudentBadgesInState(studentId, context);
    if (unlocked.length > 0) {
      mockStorage.commit();
    }
    return unlocked;
  }

  async upsertBadge(input: UpsertBadgeInput): Promise<Badge> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    if (input.id) {
      const existing = state.badges.find((b) => b.id === input.id);
      if (!existing) throw new Error('Badge não encontrado.');
      existing.title = input.title.trim();
      existing.description = input.description.trim();
      existing.iconName = input.iconName;
      existing.rarity = input.rarity;
      existing.criteriaType = input.criteriaType;
      existing.criteriaCourseId = input.criteriaCourseId || undefined;
      existing.criteriaCategoryId = input.criteriaCategoryId || undefined;
      existing.criteriaTargetCount = input.criteriaTargetCount;
      mockStorage.commit();
      return { ...existing };
    }

    const badge: Badge = {
      id: mockStorage.generateId('badge'),
      title: input.title.trim(),
      description: input.description.trim(),
      iconName: input.iconName || 'checkDouble',
      rarity: input.rarity,
      criteriaType: input.criteriaType,
      criteriaCourseId: input.criteriaCourseId || undefined,
      criteriaCategoryId: input.criteriaCategoryId || undefined,
      criteriaTargetCount: input.criteriaTargetCount ?? 1,
      createdAt: new Date().toISOString(),
    };

    state.badges.push(badge);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'BADGE_CREATED',
      targetType: 'badge',
      targetId: badge.id,
      details: `Badge "${badge.title}" criado na plataforma.`,
    });
    mockStorage.commit();
    return { ...badge };
  }

  async awardBadgeManually(
    studentId: string,
    badgeId: string,
    reason?: string,
  ): Promise<UserBadge> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const existing = state.userBadges.find(
      (ub) => ub.userId === studentId && ub.badgeId === badgeId,
    );
    if (existing) return { ...existing };

    const badge = state.badges.find((b) => b.id === badgeId);
    const student = state.users.find((u) => u.id === studentId);
    const userBadge: UserBadge = {
      id: mockStorage.generateId('ub'),
      userId: studentId,
      badgeId,
      awardedAt: new Date().toISOString(),
      reason: reason?.trim() || 'Concedido manualmente pelo administrador em modo demonstração.',
    };
    state.userBadges.push(userBadge);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'BADGE_MANUAL_AWARD',
      targetType: 'badge',
      targetId: badgeId,
      details: `Badge "${badge?.title ?? badgeId}" concedido a ${student?.name ?? studentId}.`,
    });
    mockStorage.commit();
    return { ...userBadge };
  }

  async deleteBadge(badgeId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    state.badges = state.badges.filter((b) => b.id !== badgeId);
    state.userBadges = state.userBadges.filter((ub) => ub.badgeId !== badgeId);
    mockStorage.commit();
  }
}
