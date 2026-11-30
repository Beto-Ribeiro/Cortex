import type { Enrollment } from '@/types/domain.types';
import type {
  EnrollmentFilterInput,
  EnrollmentRecord,
  EnrollmentWithCourse,
  EnrollmentWithStudent,
} from '@/types/dto.types';

/**
 * Contrato de matriculas.
 * Etapa 1: implementado por MockEnrollmentService.
 * PLANEJADO PARA A ETAPA 2: sera implementado por SupabaseEnrollmentService.
 */
export interface EnrollmentService {
  listStudentEnrollments(studentId: string): Promise<EnrollmentWithCourse[]>;
  listCourseEnrollments(courseId: string): Promise<EnrollmentWithStudent[]>;
  listAllEnrollments(filter?: EnrollmentFilterInput): Promise<EnrollmentRecord[]>;
  getEnrollment(studentId: string, courseId: string): Promise<Enrollment | null>;
  enrollStudent(studentId: string, courseId: string): Promise<Enrollment>;
  cancelEnrollment(enrollmentId: string): Promise<void>;
}
