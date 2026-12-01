import type { Badge, UserBadge } from '@/types/domain.types';
import type { StudentBadgeStatus, UpsertBadgeInput } from '@/types/dto.types';

export interface BadgeService {
  listAllBadges(): Promise<Badge[]>;
  listStudentBadges(studentId: string): Promise<StudentBadgeStatus[]>;
  evaluateAndUnlockBadges(
    studentId: string,
    context: { courseId?: string; lessonId?: string },
  ): Promise<Badge[]>;
  upsertBadge(input: UpsertBadgeInput): Promise<Badge>;
  awardBadgeManually(studentId: string, badgeId: string, reason?: string): Promise<UserBadge>;
  deleteBadge(badgeId: string): Promise<void>;
}
