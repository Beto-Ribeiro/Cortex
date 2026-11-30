import type { EnrollmentService } from '@/services/contracts/enrollment.service';
import type { Enrollment } from '@/types/domain.types';
import type {
  EnrollmentFilterInput,
  EnrollmentRecord,
  EnrollmentWithCourse,
  EnrollmentWithStudent,
} from '@/types/dto.types';
import {
  buildCourseSummaryFromState,
  computeCourseProgress,
} from './mock-progress-helper';
import { mockStorage } from './mock-storage.adapter';

export class MockEnrollmentService implements EnrollmentService {
  async listStudentEnrollments(studentId: string): Promise<EnrollmentWithCourse[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    return state.enrollments
      .filter((e) => e.studentId === studentId && e.status !== 'cancelled')
      .map((enrollment) => {
        const course = state.courses.find((c) => c.id === enrollment.courseId);
        if (!course) return null;
        return {
          enrollment: { ...enrollment },
          course: buildCourseSummaryFromState(course),
          progress: computeCourseProgress(studentId, course.id),
        };
      })
      .filter((item): item is EnrollmentWithCourse => item !== null)
      .sort((a, b) =>
        (b.enrollment.lastAccessedAt ?? b.enrollment.enrolledAt).localeCompare(
          a.enrollment.lastAccessedAt ?? a.enrollment.enrolledAt,
        ),
      );
  }

  async listCourseEnrollments(courseId: string): Promise<EnrollmentWithStudent[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    return state.enrollments
      .filter((e) => e.courseId === courseId && e.status !== 'cancelled')
      .map((enrollment) => {
        const student = state.users.find((u) => u.id === enrollment.studentId);
        if (!student) return null;
        return {
          enrollment: { ...enrollment },
          student: { ...student },
          progress: computeCourseProgress(student.id, courseId),
        };
      })
      .filter((item): item is EnrollmentWithStudent => item !== null);
  }

  async listAllEnrollments(filter?: EnrollmentFilterInput): Promise<EnrollmentRecord[]> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();

    let records = state.enrollments
      .map((enrollment) => {
        const student = state.users.find((u) => u.id === enrollment.studentId);
        const course = state.courses.find((c) => c.id === enrollment.courseId);
        if (!student || !course) return null;
        return {
          enrollment: { ...enrollment },
          student: { ...student },
          course: buildCourseSummaryFromState(course),
          progress: computeCourseProgress(student.id, course.id),
        };
      })
      .filter((item): item is EnrollmentRecord => item !== null);

    if (filter?.status && filter.status !== 'all') {
      records = records.filter((r) => r.enrollment.status === filter.status);
    }
    if (filter?.courseId && filter.courseId !== 'all') {
      records = records.filter((r) => r.course.id === filter.courseId);
    }
    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      records = records.filter(
        (r) =>
          r.student.name.toLowerCase().includes(q) ||
          r.student.email.toLowerCase().includes(q) ||
          r.course.title.toLowerCase().includes(q),
      );
    }

    return records.sort((a, b) => b.enrollment.enrolledAt.localeCompare(a.enrollment.enrolledAt));
  }

  async getEnrollment(studentId: string, courseId: string): Promise<Enrollment | null> {
    await mockStorage.simulateNetwork({ allowWhenForceError: true });
    const found = mockStorage
      .getState()
      .enrollments.find(
        (e) => e.studentId === studentId && e.courseId === courseId && e.status !== 'cancelled',
      );
    return found ? { ...found } : null;
  }

  async enrollStudent(studentId: string, courseId: string): Promise<Enrollment> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const course = state.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Curso não encontrado para matrícula.');
    if (course.status !== 'published') {
      throw new Error('Somente cursos publicados aceitam novas matrículas.');
    }

    const existing = state.enrollments.find(
      (e) => e.studentId === studentId && e.courseId === courseId && e.status !== 'cancelled',
    );
    if (existing) return { ...existing };

    const firstMod = state.modules
      .filter((m) => m.courseId === courseId)
      .sort((a, b) => a.order - b.order)[0];
    const firstLesson = firstMod
      ? state.lessons
          .filter((l) => l.moduleId === firstMod.id)
          .sort((a, b) => a.order - b.order)[0]
      : undefined;

    const now = new Date().toISOString();
    const enrollment: Enrollment = {
      id: mockStorage.generateId('enr'),
      studentId,
      courseId,
      status: 'active',
      enrolledAt: now,
      lastAccessedLessonId: firstLesson?.id,
      lastAccessedAt: now,
    };

    state.enrollments.push(enrollment);
    const student = state.users.find((u) => u.id === studentId);
    mockStorage.appendLog({
      actorId: studentId,
      actorName: student?.name ?? 'Aluno Demo',
      actorRole: student?.role ?? 'student',
      action: 'ENROLLMENT_CREATED',
      targetType: 'enrollment',
      targetId: enrollment.id,
      details: `Matrícula simulada realizada em "${course.title}".`,
    });
    mockStorage.commit();
    return { ...enrollment };
  }

  async cancelEnrollment(enrollmentId: string): Promise<void> {
    await mockStorage.simulateNetwork();
    const state = mockStorage.getState();
    const enrollment = state.enrollments.find((e) => e.id === enrollmentId);
    if (!enrollment) throw new Error('Matrícula não encontrada.');

    enrollment.status = 'cancelled';
    mockStorage.appendLog({
      actorId: state.session?.activeUserId ?? 'system',
      actorName: 'Admin Demo',
      actorRole: state.session?.role ?? 'admin',
      action: 'ENROLLMENT_CANCELLED',
      targetType: 'enrollment',
      targetId: enrollment.id,
      details: 'Matrícula cancelada no modo demonstração.',
    });
    mockStorage.commit();
  }
}
