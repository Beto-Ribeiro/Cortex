import { DEMO_BADGES_SEED } from '@/mocks/seed/badges.seed';
import { DEMO_CATEGORIES_SEED } from '@/mocks/seed/categories.seed';
import {
  DEMO_COURSES_SEED,
  DEMO_LESSONS_SEED,
  DEMO_MODULES_SEED,
} from '@/mocks/seed/courses.seed';
import {
  DEMO_ENROLLMENTS_SEED,
  DEMO_LESSON_PROGRESS_SEED,
  DEMO_USER_BADGES_SEED,
} from '@/mocks/seed/enrollments.seed';
import {
  DEMO_LOGS_SEED,
  DEMO_PLATFORM_SETTINGS_SEED,
} from '@/mocks/seed/logs.seed';
import { DEMO_USERS_SEED } from '@/mocks/seed/users.seed';
import type {
  AuditLogEntry,
  Badge,
  Category,
  Course,
  CourseModule,
  Enrollment,
  Lesson,
  LessonProgress,
  PlatformSettings,
  SimulatedSession,
  User,
  UserBadge,
} from '@/types/domain.types';

/**
 * SOLUCAO TEMPORARIA DE DEMONSTRACAO (ETAPA 1).
 * - Isolada exclusivamente na camada mock.
 * - NAO e fonte confiavel de autorizacao.
 * - NAO armazena informacoes sensiveis ou tokens reais.
 * - PLANEJADO PARA A ETAPA 2: sera substituida por PostgreSQL + Supabase Auth + RLS.
 */
const DEMO_STORAGE_KEY = 'cortex_demo_state_v1';

export interface DemoDatabaseState {
  users: User[];
  categories: Category[];
  courses: Course[];
  modules: CourseModule[];
  lessons: Lesson[];
  enrollments: Enrollment[];
  lessonProgress: LessonProgress[];
  badges: Badge[];
  userBadges: UserBadge[];
  logs: AuditLogEntry[];
  settings: PlatformSettings;
  session: SimulatedSession | null;
}

function cloneSeedState(): DemoDatabaseState {
  return {
    users: structuredClone(DEMO_USERS_SEED),
    categories: structuredClone(DEMO_CATEGORIES_SEED),
    courses: structuredClone(DEMO_COURSES_SEED),
    modules: structuredClone(DEMO_MODULES_SEED),
    lessons: structuredClone(DEMO_LESSONS_SEED),
    enrollments: structuredClone(DEMO_ENROLLMENTS_SEED),
    lessonProgress: structuredClone(DEMO_LESSON_PROGRESS_SEED),
    badges: structuredClone(DEMO_BADGES_SEED),
    userBadges: structuredClone(DEMO_USER_BADGES_SEED),
    logs: structuredClone(DEMO_LOGS_SEED),
    settings: structuredClone(DEMO_PLATFORM_SETTINGS_SEED),
    session: null,
  };
}

class MockStorageAdapter {
  private state: DemoDatabaseState;
  private simulatedLatencyMs = 80;
  private forceError = false;
  private sessionListeners = new Set<(session: SimulatedSession | null) => void>();

  constructor() {
    this.state = this.loadInitialState();
  }

  private loadInitialState(): DemoDatabaseState {
    if (typeof window === 'undefined') {
      return cloneSeedState();
    }
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (!raw) return cloneSeedState();
      const parsed = JSON.parse(raw) as Partial<DemoDatabaseState>;
      const seed = cloneSeedState();
      return {
        ...seed,
        ...parsed,
      };
    } catch {
      return cloneSeedState();
    }
  }

  private persistState(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignora erro de quota no modo demonstracao
    }
  }

  getState(): DemoDatabaseState {
    return this.state;
  }

  commit(): void {
    this.persistState();
  }

  resetToSeed(): void {
    this.state = cloneSeedState();
    this.forceError = false;
    this.persistState();
    this.notifySessionListeners();
  }

  setSimulatedLatency(ms: number): void {
    this.simulatedLatencyMs = Math.max(0, ms);
  }

  getSimulatedLatency(): number {
    return this.simulatedLatencyMs;
  }

  setForceError(enabled: boolean): void {
    this.forceError = enabled;
  }

  isForceErrorEnabled(): boolean {
    return this.forceError;
  }

  async simulateNetwork(options?: { allowWhenForceError?: boolean }): Promise<void> {
    if (this.simulatedLatencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedLatencyMs));
    }
    if (this.forceError && !options?.allowWhenForceError) {
      throw new Error(
        'Erro simulado de serviço (Modo Demonstração): falha temporária ao consultar dados simulados.',
      );
    }
  }

  setSession(session: SimulatedSession | null): void {
    this.state.session = session;
    this.persistState();
    this.notifySessionListeners();
  }

  onSessionChange(listener: (session: SimulatedSession | null) => void): () => void {
    this.sessionListeners.add(listener);
    return () => {
      this.sessionListeners.delete(listener);
    };
  }

  private notifySessionListeners(): void {
    for (const listener of this.sessionListeners) {
      listener(this.state.session);
    }
  }

  appendLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): void {
    const log: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.state.logs.unshift(log);
    this.persistState();
  }

  generateId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

export const mockStorage = new MockStorageAdapter();
