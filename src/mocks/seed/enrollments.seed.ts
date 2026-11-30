import type { Enrollment, LessonProgress, UserBadge } from '@/types/domain.types';

export const DEMO_ENROLLMENTS_SEED: Enrollment[] = [
  // Lucas (aluno@demo.local):
  // 1) Design Systems -> 100% Concluido
  {
    id: 'enr-1',
    studentId: 'user-student-1',
    courseId: 'course-design-systems',
    status: 'completed',
    enrolledAt: '2026-09-05T10:00:00.000Z',
    completedAt: '2026-11-10T16:30:00.000Z',
    lastAccessedLessonId: 'les-ds-4',
    lastAccessedAt: '2026-11-10T16:30:00.000Z',
  },
  // 2) Arquitetura React 19 -> 75% (3 de 4 aulas -> falta les-react-4 para ganhar badge!)
  {
    id: 'enr-2',
    studentId: 'user-student-1',
    courseId: 'course-react-arch',
    status: 'active',
    enrolledAt: '2026-11-01T09:00:00.000Z',
    lastAccessedLessonId: 'les-react-4',
    lastAccessedAt: '2026-11-29T20:15:00.000Z',
  },
  // 3) Algoritmos -> 25% (1 de 4 aulas)
  {
    id: 'enr-3',
    studentId: 'user-student-1',
    courseId: 'course-algorithms',
    status: 'active',
    enrolledAt: '2026-11-18T14:00:00.000Z',
    lastAccessedLessonId: 'les-alg-2',
    lastAccessedAt: '2026-11-24T11:00:00.000Z',
  },
  // 4) Padroes de Testes -> 0% (Nao iniciado)
  {
    id: 'enr-4',
    studentId: 'user-student-1',
    courseId: 'course-testing-patterns',
    status: 'active',
    enrolledAt: '2026-11-28T18:00:00.000Z',
    lastAccessedLessonId: 'les-qa-1',
    lastAccessedAt: '2026-11-28T18:00:00.000Z',
  },

  // Beatriz (beatriz.aluna@demo.local) - aluna avancada
  {
    id: 'enr-5',
    studentId: 'user-student-2',
    courseId: 'course-design-systems',
    status: 'completed',
    enrolledAt: '2026-08-01T10:00:00.000Z',
    completedAt: '2026-09-10T10:00:00.000Z',
    lastAccessedLessonId: 'les-ds-4',
    lastAccessedAt: '2026-09-10T10:00:00.000Z',
  },
  {
    id: 'enr-6',
    studentId: 'user-student-2',
    courseId: 'course-ux-research',
    status: 'completed',
    enrolledAt: '2026-09-20T10:00:00.000Z',
    completedAt: '2026-10-18T10:00:00.000Z',
    lastAccessedLessonId: 'les-ux-3',
    lastAccessedAt: '2026-10-18T10:00:00.000Z',
  },
  {
    id: 'enr-7',
    studentId: 'user-student-2',
    courseId: 'course-react-arch',
    status: 'active',
    enrolledAt: '2026-11-05T10:00:00.000Z',
    lastAccessedLessonId: 'les-react-2',
    lastAccessedAt: '2026-11-25T15:00:00.000Z',
  },

  // Gabriel (gabriel.aluno@demo.local)
  {
    id: 'enr-8',
    studentId: 'user-student-3',
    courseId: 'course-algorithms',
    status: 'active',
    enrolledAt: '2026-11-12T10:00:00.000Z',
    lastAccessedLessonId: 'les-alg-2',
    lastAccessedAt: '2026-11-22T15:00:00.000Z',
  },
  // Camila (user-student-4) propositalmente NAO possui matriculas (Empty State)
];

export const DEMO_LESSON_PROGRESS_SEED: LessonProgress[] = [
  // Lucas - Design Systems (4/4)
  {
    id: 'lp-1',
    studentId: 'user-student-1',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-1',
    isCompleted: true,
    completedAt: '2026-09-12T10:00:00.000Z',
    updatedAt: '2026-09-12T10:00:00.000Z',
  },
  {
    id: 'lp-2',
    studentId: 'user-student-1',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-2',
    isCompleted: true,
    completedAt: '2026-09-20T10:00:00.000Z',
    updatedAt: '2026-09-20T10:00:00.000Z',
  },
  {
    id: 'lp-3',
    studentId: 'user-student-1',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-3',
    isCompleted: true,
    completedAt: '2026-10-15T10:00:00.000Z',
    updatedAt: '2026-10-15T10:00:00.000Z',
  },
  {
    id: 'lp-4',
    studentId: 'user-student-1',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-4',
    isCompleted: true,
    completedAt: '2026-11-10T16:30:00.000Z',
    updatedAt: '2026-11-10T16:30:00.000Z',
  },
  // Lucas - React Arch (3/4)
  {
    id: 'lp-5',
    studentId: 'user-student-1',
    courseId: 'course-react-arch',
    lessonId: 'les-react-1',
    isCompleted: true,
    completedAt: '2026-11-02T19:00:00.000Z',
    updatedAt: '2026-11-02T19:00:00.000Z',
  },
  {
    id: 'lp-6',
    studentId: 'user-student-1',
    courseId: 'course-react-arch',
    lessonId: 'les-react-2',
    isCompleted: true,
    completedAt: '2026-11-08T20:00:00.000Z',
    updatedAt: '2026-11-08T20:00:00.000Z',
  },
  {
    id: 'lp-7',
    studentId: 'user-student-1',
    courseId: 'course-react-arch',
    lessonId: 'les-react-3',
    isCompleted: true,
    completedAt: '2026-11-19T21:00:00.000Z',
    updatedAt: '2026-11-19T21:00:00.000Z',
  },
  // Lucas - Algorithms (1/4)
  {
    id: 'lp-8',
    studentId: 'user-student-1',
    courseId: 'course-algorithms',
    lessonId: 'les-alg-1',
    isCompleted: true,
    completedAt: '2026-11-20T15:00:00.000Z',
    updatedAt: '2026-11-20T15:00:00.000Z',
  },
  // Beatriz - Design Systems (4/4) & React Arch (1/4)
  {
    id: 'lp-9',
    studentId: 'user-student-2',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-1',
    isCompleted: true,
    completedAt: '2026-08-05T10:00:00.000Z',
    updatedAt: '2026-08-05T10:00:00.000Z',
  },
  {
    id: 'lp-10',
    studentId: 'user-student-2',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-2',
    isCompleted: true,
    completedAt: '2026-08-12T10:00:00.000Z',
    updatedAt: '2026-08-12T10:00:00.000Z',
  },
  {
    id: 'lp-11',
    studentId: 'user-student-2',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-3',
    isCompleted: true,
    completedAt: '2026-08-25T10:00:00.000Z',
    updatedAt: '2026-08-25T10:00:00.000Z',
  },
  {
    id: 'lp-12',
    studentId: 'user-student-2',
    courseId: 'course-design-systems',
    lessonId: 'les-ds-4',
    isCompleted: true,
    completedAt: '2026-09-10T10:00:00.000Z',
    updatedAt: '2026-09-10T10:00:00.000Z',
  },
  {
    id: 'lp-13',
    studentId: 'user-student-2',
    courseId: 'course-react-arch',
    lessonId: 'les-react-1',
    isCompleted: true,
    completedAt: '2026-11-12T10:00:00.000Z',
    updatedAt: '2026-11-12T10:00:00.000Z',
  },
  // Gabriel - Algorithms (1/4)
  {
    id: 'lp-14',
    studentId: 'user-student-3',
    courseId: 'course-algorithms',
    lessonId: 'les-alg-1',
    isCompleted: true,
    completedAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-15T10:00:00.000Z',
  },
];

export const DEMO_USER_BADGES_SEED: UserBadge[] = [
  {
    id: 'ub-1',
    userId: 'user-student-1',
    badgeId: 'badge-first-step',
    awardedAt: '2026-09-12T10:00:00.000Z',
    reason: 'Concluiu sua primeira aula na plataforma.',
  },
  {
    id: 'ub-2',
    userId: 'user-student-1',
    badgeId: 'badge-design-master',
    awardedAt: '2026-11-10T16:30:00.000Z',
    reason: 'Concluiu 100% do curso Design Systems na Prática com Tokens e Acessibilidade.',
  },
  {
    id: 'ub-3',
    userId: 'user-student-2',
    badgeId: 'badge-first-step',
    awardedAt: '2026-08-05T10:00:00.000Z',
    reason: 'Concluiu sua primeira aula na plataforma.',
  },
  {
    id: 'ub-4',
    userId: 'user-student-2',
    badgeId: 'badge-design-master',
    awardedAt: '2026-09-10T10:00:00.000Z',
    reason: 'Concluiu 100% do curso Design Systems na Prática com Tokens e Acessibilidade.',
  },
];
