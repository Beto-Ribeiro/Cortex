import type { AuditLogEntry, PlatformSettings } from '@/types/domain.types';

export const DEMO_PLATFORM_SETTINGS_SEED: PlatformSettings = {
  platformName: 'Cortex LMS [Demonstração]',
  allowSelfRegistration: true,
  requireModerationBeforePublish: false,
  openDemoEnrollments: true,
  maintenanceBannerMessage: '',
  isMaintenanceBannerEnabled: false,
};

export const DEMO_LOGS_SEED: AuditLogEntry[] = [
  {
    id: 'log-1',
    timestamp: '2026-11-29T10:15:00.000Z',
    actorId: 'user-admin-1',
    actorName: 'Helena Costa [Admin Demo]',
    actorRole: 'admin',
    action: 'COURSE_PUBLISHED',
    targetType: 'course',
    targetId: 'course-react-arch',
    details: 'Curso "Arquitetura Frontend Escalável com React 19 e TypeScript" aprovado e publicado no catálogo.',
  },
  {
    id: 'log-2',
    timestamp: '2026-11-29T11:40:00.000Z',
    actorId: 'user-student-1',
    actorName: 'Lucas Ferreira [Aluno Demo]',
    actorRole: 'student',
    action: 'BADGE_AWARDED',
    targetType: 'badge',
    targetId: 'badge-design-master',
    details: 'Badge simulado "Guardião dos Tokens" liberado após 100% de conclusão do curso.',
  },
  {
    id: 'log-3',
    timestamp: '2026-11-29T14:05:00.000Z',
    actorId: 'user-teacher-1',
    actorName: 'Prof. Rafael Mendes [Demo]',
    actorRole: 'teacher',
    action: 'COURSE_DRAFT_CREATED',
    targetType: 'course',
    targetId: 'course-microfrontends-draft',
    details: 'Rascunho "Microfrontends e Observabilidade em Produção" criado para revisão curricular.',
  },
  {
    id: 'log-4',
    timestamp: '2026-11-30T09:20:00.000Z',
    actorId: 'user-admin-1',
    actorName: 'Helena Costa [Admin Demo]',
    actorRole: 'admin',
    action: 'USER_SUSPENDED',
    targetType: 'user',
    targetId: 'user-student-5',
    details: 'Conta de demonstração Diego Almeida marcada como suspensa para validação de acesso.',
  },
];
