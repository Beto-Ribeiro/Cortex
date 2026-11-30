import { isSupabaseConfigured } from '@/lib/supabase';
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
import { mockStorage } from './mock/mock-storage.adapter';
import { MockUserService } from './mock/mock-user.service';
import { SupabaseAuthService } from './supabase/supabase-auth.service';
import { SupabaseBadgeService } from './supabase/supabase-badge.service';
import { SupabaseCourseService } from './supabase/supabase-course.service';
import { SupabaseEnrollmentService } from './supabase/supabase-enrollment.service';
import { SupabaseFileService } from './supabase/supabase-file.service';
import { SupabaseProgressService } from './supabase/supabase-progress.service';
import { SupabaseUserService } from './supabase/supabase-user.service';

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
 * ETAPA 2: Quando VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY estao configuradas,
 * a aplicacao utiliza os adaptadores reais do Supabase. Em testes unitarios ou sem env,
 * mantem as implementacoes Mock.
 */
export const services: ServiceRegistry = isSupabaseConfigured
  ? {
      auth: new SupabaseAuthService(),
      users: new SupabaseUserService(),
      courses: new SupabaseCourseService(),
      enrollments: new SupabaseEnrollmentService(),
      progress: new SupabaseProgressService(),
      badges: new SupabaseBadgeService(),
      files: new SupabaseFileService(),
    }
  : {
      auth: new MockAuthService(),
      users: new MockUserService(),
      courses: new MockCourseService(),
      enrollments: new MockEnrollmentService(),
      progress: new MockProgressService(),
      badges: new MockBadgeService(),
      files: new MockFileService(),
    };

export const demoSimulationControls = {
  isForceErrorEnabled: () => mockStorage.isForceErrorEnabled(),
  setForceError: (enabled: boolean) => mockStorage.setForceError(enabled),
  getSimulatedLatency: () => mockStorage.getSimulatedLatency(),
  setSimulatedLatency: (ms: number) => mockStorage.setSimulatedLatency(ms),
  resetDemoDatabase: () => mockStorage.resetToSeed(),
};
