import type {
  AuditLogEntry,
  PlatformSettings,
  User,
  UserRole,
  UserStatus,
} from '@/types/domain.types';
import type {
  CreateUserInput,
  PublicTeacherProfile,
  UpdateUserProfileInput,
  UserFilterInput,
} from '@/types/dto.types';

export interface UserService {
  listUsers(filter?: UserFilterInput): Promise<User[]>;
  getUserById(userId: string): Promise<User | null>;
  getPublicTeacherProfile(teacherId: string): Promise<PublicTeacherProfile | null>;
  createUser(input: CreateUserInput): Promise<User>;
  updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<User>;
  updateUserRole(userId: string, role: UserRole): Promise<User>;
  updateUserStatus(userId: string, status: UserStatus): Promise<User>;
  listAuditLogs(): Promise<AuditLogEntry[]>;
  getPlatformSettings(): Promise<PlatformSettings>;
  updatePlatformSettings(settings: PlatformSettings): Promise<PlatformSettings>;
}
