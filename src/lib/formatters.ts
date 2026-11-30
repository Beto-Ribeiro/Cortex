import type {
  CourseLevel,
  CourseStatus,
  EnrollmentStatus,
  LessonContentType,
  UserRole,
  UserStatus,
} from '@/types/domain.types';

export function formatDatePtBr(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimePtBr(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}min` : `${hours}h`;
}

export const roleLabelMap: Record<UserRole, string> = {
  student: 'Aluno',
  teacher: 'Professor',
  admin: 'Administrador',
};

export const userStatusLabelMap: Record<UserStatus, string> = {
  active: 'Ativo',
  suspended: 'Suspenso',
};

export const courseStatusLabelMap: Record<CourseStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  archived: 'Arquivado',
};

export const courseLevelLabelMap: Record<CourseLevel, string> = {
  beginner: 'Iniciante',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
};

export const lessonTypeLabelMap: Record<LessonContentType, string> = {
  video: 'Vídeo',
  text: 'Texto',
  file: 'Arquivo',
  mixed: 'Conteúdo Misto',
};

export const enrollmentStatusLabelMap: Record<EnrollmentStatus, string> = {
  active: 'Em andamento',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};
