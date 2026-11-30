import { getSupabaseClient } from '@/lib/supabase';
import type { BadgeService } from '@/services/contracts/badge.service';
import { MockBadgeService } from '@/services/mock/mock-badge.service';
import type { Badge, BadgeCriteriaType, UserBadge } from '@/types/domain.types';
import type { StudentBadgeStatus, UpsertBadgeInput } from '@/types/dto.types';
import {
  isSchemaMissingError,
  markSchemaMissingNotice,
  resolveFallbackUserId,
} from './supabase-fallback';

interface BadgeRow {
  id: string;
  title: string;
  description: string;
  icon_name: string;
  rarity: Badge['rarity'];
  criteria_type: BadgeCriteriaType;
  criteria_course_id?: string | null;
  criteria_category_id?: string | null;
  criteria_target_count?: number | null;
  created_at: string;
}

function mapBadge(row: BadgeRow): Badge {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    iconName: row.icon_name,
    rarity: row.rarity,
    criteriaType: row.criteria_type,
    criteriaCourseId: row.criteria_course_id ?? undefined,
    criteriaCategoryId: row.criteria_category_id ?? undefined,
    criteriaTargetCount: row.criteria_target_count ?? undefined,
    createdAt: row.created_at,
  };
}

export class SupabaseBadgeService implements BadgeService {
  private fallback = new MockBadgeService();

  async listAllBadges(): Promise<Badge[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from('badges').select('*').order('created_at');
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listAllBadges();
      }
      throw new Error(error.message);
    }
    return ((data ?? []) as BadgeRow[]).map(mapBadge);
  }

  async listStudentBadges(studentId: string): Promise<StudentBadgeStatus[]> {
    const supabase = getSupabaseClient();
    const [
      { data: badges, error },
      { data: unlockedRows },
      { data: completedLessons },
      { data: completedEnrollments },
    ] = await Promise.all([
      supabase.from('badges').select('*').order('created_at'),
      supabase.from('user_badges').select('*').eq('user_id', studentId),
      supabase
        .from('lesson_progress')
        .select('id')
        .eq('student_id', studentId)
        .eq('is_completed', true),
      supabase
        .from('enrollments')
        .select('course_id')
        .eq('student_id', studentId)
        .eq('status', 'completed'),
    ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.listStudentBadges(await resolveFallbackUserId(studentId));
      }
      throw new Error(error.message);
    }

    const completedLessonsCount = (completedLessons ?? []).length;
    const completedCoursesCount = (completedEnrollments ?? []).length;
    const unlockedMap = new Map(
      ((unlockedRows ?? []) as Array<{ badge_id: string; awarded_at: string; reason: string }>).map(
        (u) => [u.badge_id, u],
      ),
    );

    return ((badges ?? []) as BadgeRow[]).map((row) => {
      const badge = mapBadge(row);
      const unlocked = unlockedMap.get(badge.id);
      const target = badge.criteriaTargetCount ?? 1;
      let current = unlocked ? target : 0;

      if (!unlocked) {
        if (badge.criteriaType === 'first_lesson') {
          current = Math.min(completedLessonsCount, target);
        } else if (badge.criteriaType === 'courses_count') {
          current = Math.min(completedCoursesCount, target);
        }
      }

      const progressPercent = unlocked
        ? 100
        : Math.min(100, Math.round((current / Math.max(target, 1)) * 100));

      return {
        badge,
        isUnlocked: Boolean(unlocked),
        awardedAt: unlocked?.awarded_at,
        reason: unlocked?.reason,
        progressCurrent: current,
        progressTarget: target,
        progressPercent,
      };
    });
  }

  async evaluateAndUnlockBadges(
    studentId: string,
    context: { courseId?: string; lessonId?: string },
  ): Promise<Badge[]> {
    const supabase = getSupabaseClient();
    const [
      { data: badges, error },
      { data: existingRows },
      { data: completedLessons },
      { data: completedEnrollments },
    ] = await Promise.all([
      supabase.from('badges').select('*'),
      supabase.from('user_badges').select('badge_id').eq('user_id', studentId),
      supabase
        .from('lesson_progress')
        .select('id')
        .eq('student_id', studentId)
        .eq('is_completed', true),
      supabase
        .from('enrollments')
        .select('course_id')
        .eq('student_id', studentId)
        .eq('status', 'completed'),
    ]);

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.evaluateAndUnlockBadges(
          await resolveFallbackUserId(studentId),
          context,
        );
      }
      throw new Error(error.message);
    }

    const existingIds = new Set(
      ((existingRows ?? []) as Array<{ badge_id: string }>).map((r) => r.badge_id),
    );
    const completedLessonsCount = (completedLessons ?? []).length;
    const completedCourseIds = new Set(
      ((completedEnrollments ?? []) as Array<{ course_id: string }>).map((e) => e.course_id),
    );
    if (context.courseId) {
      completedCourseIds.add(context.courseId);
    }

    const newlyUnlocked: Badge[] = [];

    for (const row of (badges ?? []) as BadgeRow[]) {
      const badge = mapBadge(row);
      if (existingIds.has(badge.id)) continue;

      let eligible = false;
      if (badge.criteriaType === 'first_lesson') {
        eligible = completedLessonsCount >= (badge.criteriaTargetCount ?? 1);
      } else if (badge.criteriaType === 'course_completion') {
        eligible = Boolean(badge.criteriaCourseId && completedCourseIds.has(badge.criteriaCourseId));
      } else if (badge.criteriaType === 'courses_count') {
        eligible = completedCourseIds.size >= (badge.criteriaTargetCount ?? 1);
      }

      if (eligible) {
        await supabase.from('user_badges').upsert(
          {
            id: `ub-${studentId.slice(0, 6)}-${badge.id}`,
            user_id: studentId,
            badge_id: badge.id,
            awarded_at: new Date().toISOString(),
            reason: badge.description,
          },
          { onConflict: 'user_id,badge_id' },
        );
        newlyUnlocked.push(badge);
      }
    }

    return newlyUnlocked;
  }

  async upsertBadge(input: UpsertBadgeInput): Promise<Badge> {
    const supabase = getSupabaseClient();
    const id = input.id ?? `badge-${crypto.randomUUID().slice(0, 8)}`;

    const { data, error } = await supabase
      .from('badges')
      .upsert({
        id,
        title: input.title.trim(),
        description: input.description.trim(),
        icon_name: input.iconName || 'success',
        rarity: input.rarity,
        criteria_type: input.criteriaType,
        criteria_course_id: input.criteriaCourseId || null,
        criteria_category_id: input.criteriaCategoryId || null,
        criteria_target_count: input.criteriaTargetCount ?? 1,
      })
      .select('*')
      .single();

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.upsertBadge(input);
      }
      throw new Error(error.message);
    }

    return mapBadge(data as BadgeRow);
  }

  async awardBadgeManually(
    studentId: string,
    badgeId: string,
    reason?: string,
  ): Promise<UserBadge> {
    const supabase = getSupabaseClient();
    const id = `ub-${studentId.slice(0, 6)}-${badgeId}`;
    const now = new Date().toISOString();
    const textReason = reason?.trim() || 'Concedido manualmente pelo administrador.';

    const { error } = await supabase.from('user_badges').upsert(
      {
        id,
        user_id: studentId,
        badge_id: badgeId,
        awarded_at: now,
        reason: textReason,
      },
      { onConflict: 'user_id,badge_id' },
    );

    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.awardBadgeManually(studentId, badgeId, reason);
      }
      throw new Error(error.message);
    }

    return {
      id,
      userId: studentId,
      badgeId,
      awardedAt: now,
      reason: textReason,
    };
  }

  async deleteBadge(badgeId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('badges').delete().eq('id', badgeId);
    if (error) {
      if (isSchemaMissingError(error)) {
        markSchemaMissingNotice(error);
        return this.fallback.deleteBadge(badgeId);
      }
      throw new Error(error.message);
    }
  }
}
