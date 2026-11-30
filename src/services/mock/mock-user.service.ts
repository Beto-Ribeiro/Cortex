import type { UserService } from '@/services/contracts/user.service';
import type {
  AuditLogEntry,
  PlatformSettings,
  User,
  UserRole,
  UserStatus,
} from '@/types/domain.types';
import type {
  CourseSummary,
  CreateUserInput,
  PublicTeacherProfile,
  UpdateUserProfileInput,
  UserFilterInput,
} from '@/types/dto.types';
import { mockStorage } from './mock-storage.adapter';

export class MockUserService implements UserService {
  async listUsers(filter?: UserFilterInput): Promise<User[]> {
    await mockStorage.simulateNetwork();
    let users = [...mockStorage.getState().users];

    if (filter?.role && filter.role !== 'all') {
      users = users.filter((u) => u.role === filter.role);
    }
    if (filter?.status && filter.status !== 'all') {
      users = users.filter((u) => u.status === filter.status);
    }
    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.specialty ?? '').toLowerCase().includes(q),
      );
    }

    return users.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async getUserById(userId: string): Promise<User | null> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    return mockStorage.getState().users.find((u) => u.id === userId) ?? null;
  }

  async getPublicTeacherProfile(teacherId: string): Promise<PublicTeacherProfile | null> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const teacher = state.users.find((u) => u.id === teacherId && u.role === 'teacher');
    if (!teacher) return null;

    const teacherCourses = state.courses.filter(
      (c) => c.teacherId === teacher.id && c.status === 'published',
    );

    const publishedCourses: CourseSummary[] = teacherCourses.map((course) => {
      const category = state.categories.find((cat) => cat.id === course.categoryId);
      const modules = state.modules.filter((m) => m.courseId === course.id);
      const lessons = state.lessons.filter((l) => l.courseId === course.id);
      const enrolledStudentsCount = state.enrollments.filter(
        (e) => e.courseId === course.id && e.status !== 'cancelled',
      ).length;

      return {
        ...course,
        categoryName: category?.name ?? 'Geral',
        categorySlug: category?.slug ?? 'geral',
        teacherName: teacher.name,
        teacherTitle: teacher.title,
        modulesCount: modules.length,
        lessonsCount: lessons.length,
        enrolledStudentsCount,
      };
    });

    const uniqueStudentIds = new Set(
      state.enrollments
        .filter(
          (e) =>
            e.status !== 'cancelled' &&
            teacherCourses.some((c) => c.id === e.courseId),
        )
        .map((e) => e.studentId),
    );

    return {
      teacher,
      publishedCourses,
      totalStudents: uniqueStudentIds.size,
      totalPublishedCourses: publishedCourses.length,
    };
  }

  async createUser(input: CreateUserInput): Promise<User> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const email = input.email.trim().toLowerCase();

    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('Já existe um usuário simulado com este e-mail.');
    }

    const now = new Date().toISOString();
    const initials = input.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    const user: User = {
      id: mockStorage.generateId('user'),
      name: input.name.trim(),
      email,
      role: input.role,
      status: 'active',
      title: input.title?.trim(),
      bio: input.bio?.trim(),
      specialty: input.specialty?.trim(),
      avatarLabel: initials || 'US',
      createdAt: now,
      updatedAt: now,
    };

    state.users.push(user);
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'USER_CREATED',
      targetType: 'user',
      targetId: user.id,
      details: `Usuário simulado "${user.name}" (${user.role}) criado.`,
    });
    mockStorage.commit();
    return user;
  }

  async updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<User> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error('Usuário não encontrado.');

    user.name = input.name.trim();
    user.title = input.title?.trim();
    user.bio = input.bio?.trim();
    user.specialty = input.specialty?.trim();
    user.updatedAt = new Date().toISOString();

    mockStorage.appendLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'PROFILE_UPDATED',
      targetType: 'user',
      targetId: user.id,
      details: `Dados de perfil atualizados para ${user.name}.`,
    });
    mockStorage.commit();
    return { ...user };
  }

  async updateUserRole(userId: string, role: UserRole): Promise<User> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error('Usuário não encontrado.');

    user.role = role;
    user.updatedAt = new Date().toISOString();

    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'USER_ROLE_CHANGED',
      targetType: 'user',
      targetId: user.id,
      details: `Perfil de ${user.name} alterado para ${role}.`,
    });
    mockStorage.commit();
    return { ...user };
  }

  async updateUserStatus(userId: string, status: UserStatus): Promise<User> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error('Usuário não encontrado.');

    user.status = status;
    user.updatedAt = new Date().toISOString();

    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      targetType: 'user',
      targetId: user.id,
      details: `Status de ${user.name} alterado para ${status}.`,
    });
    mockStorage.commit();
    return { ...user };
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    await mockStorage.simulateNetwork();
    return [...mockStorage.getState().logs];
  }

  async getPlatformSettings(): Promise<PlatformSettings> {
    await mockStorage.simulateNetwork();
    return { ...mockStorage.getState().settings };
  }

  async updatePlatformSettings(settings: PlatformSettings): Promise<PlatformSettings> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    state.settings = { ...settings };
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: 'admin',
      action: 'SETTINGS_UPDATED',
      targetType: 'settings',
      details: `Configurações gerais da plataforma atualizadas (${settings.platformName}).`,
    });
    mockStorage.commit();
    return { ...state.settings };
  }
}
