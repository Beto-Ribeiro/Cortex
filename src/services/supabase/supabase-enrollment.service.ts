import { getSupabaseClient } from '@/lib/supabase';
import type { EnrollmentService } from '@/services/contracts/enrollment.service';
import type { Enrollment, EnrollmentStatus, UserRole } from '@/types/domain.types';
import type {
  CourseProgressSummary,
  EnrollmentFilterInput,
  EnrollmentRecord,
  EnrollmentWithCourse,
  EnrollmentWithStudent,
} from '@/types/dto.types';
import { recordAuditLog } from './audit-logger';
import { SupabaseCourseService } from './supabase-course.service';
import { SupabaseUserService } from './supabase-user.service';

interface EnrollmentRow {
  id: string;
  student_id: string;
  course_id: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  completed_at?: string | null;
  last_accessed_lesson_id?: string | null;
  last_accessed_at?: string | null;
}

function mapEnrollment(row: EnrollmentRow): Enrollment {
  return {
    id: row.id,
    studentId: row.student_id,
    courseId: row.course_id,
    status: row.status,
    enrolledAt: row.enrolled_at,
    completedAt: row.completed_at ?? undefined,
    lastAccessedLessonId: row.last_accessed_lesson_id ?? undefined,
    lastAccessedAt: row.last_accessed_at ?? undefined,
  };
}

export class SupabaseEnrollmentService implements EnrollmentService {
  private courseService = new SupabaseCourseService();
  private userService = new SupabaseUserService();

  private async computeProgress(
    studentId: string,
    courseId: string,
  ): Promise<CourseProgressSummary> {
    const supabase = getSupabaseClient();
    const [{ data: mods }, { data: lessons }, { data: progressRows }] = await Promise.all([
      supabase
        .from('modules')
        .select('id, sort_order')
        .eq('course_id', courseId)
        .order('sort_order'),
      supabase
        .from('lessons')
        .select('id, module_id, sort_order')
        .eq('course_id', courseId)
        .order('sort_order'),
      supabase
        .from('lesson_progress')
        .select('lesson_id, is_completed')
        .eq('student_id', studentId)
        .eq('course_id', courseId)
        .eq('is_completed', true),
    ]);

    const orderedLessons = ((mods ?? []) as Array<{ id: string }>).flatMap((m) =>
      ((lessons ?? []) as Array<{ id: string; module_id: string }>).filter(
        (l) => l.module_id === m.id,
      ),
    );

    const completedSet = new Set(
      ((progressRows ?? []) as Array<{ lesson_id: string }>).map((r) => r.lesson_id),
    );
    const completedLessonIds = orderedLessons
      .filter((l) => completedSet.has(l.id))
      .map((l) => l.id);
    const totalLessons = orderedLessons.length;
    const completedLessons = completedLessonIds.length;
    const percentage = totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);
    const isCompleted = totalLessons > 0 && completedLessons === totalLessons;
    const nextLesson = orderedLessons.find((l) => !completedSet.has(l.id)) ?? orderedLessons[0];

    return {
      courseId,
      studentId,
      totalLessons,
      completedLessons,
      percentage,
      isCompleted,
      completedLessonIds,
      nextLessonId: nextLesson?.id,
    };
  }

  async listStudentEnrollments(studentId: string): Promise<EnrollmentWithCourse[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('enrollments')
      .select('*')
      .eq('student_id', studentId)
      .neq('status', 'cancelled')
      .order('enrolled_at', { ascending: false });

    if (error) {
      throw new Error(`Erro ao carregar matrículas do aluno: ${error.message}`);
    }

    const rows = (data ?? []) as EnrollmentRow[];
    if (rows.length === 0) return [];

    const courses = await this.courseService.listAllCoursesForAdmin();
    const courseMap = new Map(courses.map((c) => [c.id, c]));

    const items = await Promise.all(
      rows.map(async (row) => {
        const course = courseMap.get(row.course_id);
        if (!course) return null;
        return {
          enrollment: mapEnrollment(row),
          course,
          progress: await this.computeProgress(studentId, row.course_id),
        };
      }),
    );

    return items.filter((i): i is EnrollmentWithCourse => i !== null);
  }

  async listCourseEnrollments(courseId: string): Promise<EnrollmentWithStudent[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('enrollments')
      .select('*')
      .eq('course_id', courseId)
      .neq('status', 'cancelled');

    if (error) {
      throw new Error(`Erro ao listar alunos matriculados: ${error.message}`);
    }

    const rows = (data ?? []) as EnrollmentRow[];
    if (rows.length === 0) return [];

    const users = await this.userService.listUsers();
    const userMap = new Map(users.map((u) => [u.id, u]));

    const items = await Promise.all(
      rows.map(async (row) => {
        const student = userMap.get(row.student_id);
        if (!student) return null;
        return {
          enrollment: mapEnrollment(row),
          student,
          progress: await this.computeProgress(row.student_id, courseId),
        };
      }),
    );

    return items.filter((i): i is EnrollmentWithStudent => i !== null);
  }

  async listAllEnrollments(filter?: EnrollmentFilterInput): Promise<EnrollmentRecord[]> {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('enrollments')
      .select('*')
      .order('enrolled_at', { ascending: false });

    if (filter?.status && filter.status !== 'all') {
      query = query.eq('status', filter.status);
    }
    if (filter?.courseId && filter.courseId !== 'all') {
      query = query.eq('course_id', filter.courseId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Erro ao carregar matrículas: ${error.message}`);
    }

    const rows = (data ?? []) as EnrollmentRow[];
    if (rows.length === 0) return [];

    const [users, courses] = await Promise.all([
      this.userService.listUsers(),
      this.courseService.listAllCoursesForAdmin(),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const courseMap = new Map(courses.map((c) => [c.id, c]));

    const records = await Promise.all(
      rows.map(async (row) => {
        const student = userMap.get(row.student_id);
        const course = courseMap.get(row.course_id);
        if (!student || !course) return null;
        return {
          enrollment: mapEnrollment(row),
          student,
          course,
          progress: await this.computeProgress(row.student_id, row.course_id),
        };
      }),
    );

    let filtered = records.filter((r): r is EnrollmentRecord => r !== null);
    if (filter?.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.student.name.toLowerCase().includes(q) ||
          r.student.email.toLowerCase().includes(q) ||
          r.course.title.toLowerCase().includes(q),
      );
    }
    return filtered;
  }

  async getEnrollment(studentId: string, courseId: string): Promise<Enrollment | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('enrollments')
      .select('*')
      .eq('student_id', studentId)
      .eq('course_id', courseId)
      .neq('status', 'cancelled')
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao verificar matrícula: ${error.message}`);
    }

    return data ? mapEnrollment(data as EnrollmentRow) : null;
  }

  async enrollStudent(studentId: string, courseId: string): Promise<Enrollment> {
    const supabase = getSupabaseClient();

    const { data: settingsRow } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 'global')
      .maybeSingle();

    const sRow = settingsRow as
      | { open_enrollments?: boolean; open_demo_enrollments?: boolean }
      | null;
    const isOpen = sRow ? (sRow.open_enrollments ?? sRow.open_demo_enrollments ?? true) : true;

    if (!isOpen) {
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user?.id;
      const { data: caller } = uid
        ? await supabase.from('profiles').select('role').eq('id', uid).maybeSingle()
        : { data: null };

      if ((caller as { role?: UserRole } | null)?.role !== 'admin') {
        throw new Error('Novas matrículas autônomas estão temporariamente fechadas.');
      }
    }

    const { data: existingAny, error: findErr } = await supabase
      .from('enrollments')
      .select('*')
      .eq('student_id', studentId)
      .eq('course_id', courseId)
      .maybeSingle();

    if (findErr) {
      throw new Error(`Erro ao consultar matrícula existente: ${findErr.message}`);
    }

    const now = new Date().toISOString();

    if (existingAny) {
      const existingRow = existingAny as EnrollmentRow;
      if (existingRow.status !== 'cancelled') {
        return mapEnrollment(existingRow);
      }

      const { data: reactivated, error: reactivateErr } = await supabase
        .from('enrollments')
        .update({
          status: 'active',
          enrolled_at: now,
          completed_at: null,
          last_accessed_at: now,
        })
        .eq('id', existingRow.id)
        .select('*')
        .single();

      if (reactivateErr) {
        throw new Error(`Erro ao reativar matrícula: ${reactivateErr.message}`);
      }

      await recordAuditLog({
        action: 'ENROLLMENT_REACTIVATED',
        targetType: 'enrollment',
        targetId: existingRow.id,
        details: `Matrícula reativada no curso ${courseId}.`,
      });

      return mapEnrollment(reactivated as EnrollmentRow);
    }

    const id = `enr-${crypto.randomUUID().slice(0, 8)}`;
    const { data, error } = await supabase
      .from('enrollments')
      .insert({
        id,
        student_id: studentId,
        course_id: courseId,
        status: 'active',
        enrolled_at: now,
        last_accessed_at: now,
      })
      .select('*')
      .single();

    if (error) {
      throw new Error(`Erro ao realizar matrícula: ${error.message}`);
    }

    await recordAuditLog({
      action: 'ENROLLMENT_CREATED',
      targetType: 'enrollment',
      targetId: id,
      details: `Nova matrícula confirmada no curso ${courseId}.`,
    });

    return mapEnrollment(data as EnrollmentRow);
  }

  async cancelEnrollment(enrollmentId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('enrollments')
      .update({ status: 'cancelled' })
      .eq('id', enrollmentId);

    if (error) {
      throw new Error(`Erro ao cancelar matrícula: ${error.message}`);
    }

    await recordAuditLog({
      action: 'ENROLLMENT_CANCELLED',
      targetType: 'enrollment',
      targetId: enrollmentId,
      details: `Matrícula ${enrollmentId} cancelada.`,
    });
  }
}
