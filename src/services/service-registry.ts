import type {
  AuthService,
  BadgeService,
  CourseService,
  EnrollmentService,
  FileService,
  ProgressService,
  UserService,
} from './contracts';
import { MockAuthService } from './mock/mock-auth.service';
import { MockBadgeService } from './mock/mock-badge.service';
import { MockCourseService } from './mock/mock-course.service';
import { MockEnrollmentService } from './mock/mock-enrollment.service';
import { MockFileService } from './mock/mock-file.service';
import { MockProgressService } from './mock/mock-progress.service';
import { MockUserService } from './mock/mock-user.service';
import { mockStorage } from './mock/mock-storage.adapter';

export interface ServiceRegistry {
  auth: AuthService;
  users: UserService;
  courses: CourseService;
  enrollments: EnrollmentService;
  progress: ProgressService;
  badges: BadgeService;
  files: FileService;
}

/**
 * ETAPA 1: Todas as interfaces de servico apontam exclusivamente para implementacoes Mock.
 * PLANEJADO PARA A ETAPA 2: substituir estas instancias por Supabase*Service
 * sem alterar hooks, paginas ou componentes visuais.
 */
export const services: ServiceRegistry = {
  auth: new MockAuthService(),
  users: new MockUserService(),
  courses: new MockCourseService(),
  enrollments: new MockEnrollmentService(),
  progress: new MockProgressService(),
  badges: new MockBadgeService(),
  files: new MockFileService(),
};

/**
 * Controles auxiliares exclusivos da barra de demonstracao da Etapa 1.
 */
export const demoSimulationControls = {
  isForceErrorEnabled: () => mockStorage.isForceErrorEnabled(),
  setForceError: (enabled: boolean) => mockStorage.setForceError(enabled),
  getSimulatedLatency: () => mockStorage.getSimulatedLatency(),
  setSimulatedLatency: (ms: number) => mockStorage.setSimulatedLatency(ms),
  resetDemoDatabase: () => mockStorage.resetToSeed(),
};
