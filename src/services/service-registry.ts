import type {
  AuthService,
  BadgeService,
  CourseService,
  EnrollmentService,
  FileService,
  ProgressService,
  UserService,
} from './contracts';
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

export const services: ServiceRegistry = {
  auth: new SupabaseAuthService(),
  users: new SupabaseUserService(),
  courses: new SupabaseCourseService(),
  enrollments: new SupabaseEnrollmentService(),
  progress: new SupabaseProgressService(),
  badges: new SupabaseBadgeService(),
  files: new SupabaseFileService(),
};
