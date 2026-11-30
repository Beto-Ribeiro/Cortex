import type { AuthService } from '@/services/contracts/auth.service';
import type { SimulatedSession, UserRole } from '@/types/domain.types';
import type { RegisterUserInput } from '@/types/dto.types';
import { mockStorage } from './mock-storage.adapter';

const DEFAULT_DEMO_USER_BY_ROLE: Record<UserRole, string> = {
  student: 'user-student-1',
  teacher: 'user-teacher-1',
  admin: 'user-admin-1',
};

export class MockAuthService implements AuthService {
  async getCurrentSession(): Promise<SimulatedSession | null> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    return mockStorage.getState().session;
  }

  async loginWithCredentials(
    email: string,
    _passwordIgnoredInDemo: string,
  ): Promise<SimulatedSession> {
    await mockStorage.simulateNetwork();
    const normalized = email.trim().toLowerCase();
    const user = mockStorage
      .getState()
      .users.find((u) => u.email.toLowerCase() === normalized);

    if (!user) {
      throw new Error(
        'Conta de demonstração não encontrada. Utilize aluno@demo.local, professor@demo.local ou admin@demo.local.',
      );
    }

    if (user.status === 'suspended') {
      throw new Error(
        'Esta conta de demonstração está marcada como suspensa e não pode iniciar sessão.',
      );
    }

    const session: SimulatedSession = {
      isDemoSession: true,
      activeUserId: user.id,
      role: user.role,
      startedAt: new Date().toISOString(),
      isExpired: false,
    };

    mockStorage.setSession(session);
    mockStorage.appendLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'DEMO_LOGIN',
      targetType: 'auth',
      details: `Sessão simulada iniciada via formulário de login (${user.email}).`,
    });
    return session;
  }

  async loginAsDemoRole(role: UserRole, userId?: string): Promise<SimulatedSession> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const state = mockStorage.getState();
    const targetId = userId ?? DEFAULT_DEMO_USER_BY_ROLE[role];
    const user =
      state.users.find((u) => u.id === targetId) ??
      state.users.find((u) => u.role === role && u.status === 'active');

    if (!user) {
      throw new Error(`Nenhum usuário demo ativo encontrado para o perfil ${role}.`);
    }

    if (user.status === 'suspended') {
      throw new Error('Usuário suspenso no modo de demonstração.');
    }

    const session: SimulatedSession = {
      isDemoSession: true,
      activeUserId: user.id,
      role: user.role,
      startedAt: new Date().toISOString(),
      isExpired: false,
    };

    mockStorage.setSession(session);
    mockStorage.appendLog({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'DEMO_PROFILE_SWITCH',
      targetType: 'auth',
      details: `Perfil alternado em modo demonstração para ${user.name} (${user.role}).`,
    });
    return session;
  }

  async registerSimulatedUser(input: RegisterUserInput): Promise<SimulatedSession> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const normalizedEmail = input.email.trim().toLowerCase();

    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Já existe uma conta simulada com este e-mail.');
    }

    const now = new Date().toISOString();
    const initials = input.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

    const newUser = {
      id: mockStorage.generateId('user'),
      name: `${input.name.trim()} [Demo]`,
      email: normalizedEmail,
      role: input.role,
      status: 'active' as const,
      title: input.role === 'teacher' ? 'Professor Convidado (Demo)' : 'Aluno Cortex (Demo)',
      bio: 'Conta criada localmente no modo de demonstração da Etapa 1.',
      avatarLabel: initials || 'CX',
      createdAt: now,
      updatedAt: now,
    };

    state.users.push(newUser);

    const session: SimulatedSession = {
      isDemoSession: true,
      activeUserId: newUser.id,
      role: newUser.role,
      startedAt: now,
      isExpired: false,
    };

    mockStorage.setSession(session);
    mockStorage.appendLog({
      actorId: newUser.id,
      actorName: newUser.name,
      actorRole: newUser.role,
      action: 'DEMO_REGISTER',
      targetType: 'user',
      targetId: newUser.id,
      details: `Cadastro simulado concluído para ${newUser.email}.`,
    });

    return session;
  }

  async requestPasswordRecovery(email: string): Promise<{ message: string }> {
    await mockStorage.simulateNetwork();
    return {
      message: `Simulação concluída: se ${email} existisse em produção, um link de redefinição seria enviado (Etapa 2).`,
    };
  }

  async resetPasswordSimulated(
    _token: string,
    _newPassword: string,
  ): Promise<{ message: string }> {
    await mockStorage.simulateNetwork();
    return {
      message: 'Senha redefinida apenas visualmente no modo de demonstração.',
    };
  }

  async simulateSessionExpiry(): Promise<void> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const current = mockStorage.getState().session;
    if (!current) return;
    mockStorage.setSession({
      ...current,
      isExpired: true,
    });
  }

  async clearSimulatedExpiry(): Promise<SimulatedSession | null> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const current = mockStorage.getState().session;
    if (!current) return null;
    const restored: SimulatedSession = {
      ...current,
      isExpired: false,
      startedAt: new Date().toISOString(),
    };
    mockStorage.setSession(restored);
    return restored;
  }

  async logout(): Promise<void> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const current = mockStorage.getState().session;
    if (current) {
      const user = mockStorage.getState().users.find((u) => u.id === current.activeUserId);
      if (user) {
        mockStorage.appendLog({
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          action: 'DEMO_LOGOUT',
          targetType: 'auth',
          details: 'Sessão simulada encerrada pelo usuário.',
        });
      }
    }
    mockStorage.setSession(null);
  }

  onSessionChange(listener: (session: SimulatedSession | null) => void): () => void {
    return mockStorage.onSessionChange(listener);
  }
}
