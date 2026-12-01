import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInMemorySupabaseTestHarness } from '@/test/supabase-memory-client';

const harness = createInMemorySupabaseTestHarness();

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  getSupabaseConfig: () => ({
    url: 'https://test-project.supabase.co',
    publicKey: 'test-publishable-key',
  }),
  getSupabaseClient: () => harness.client,
  createEphemeralSupabaseClient: () => harness.createEphemeral(),
  setSupabaseClient: vi.fn(),
}));

import { App } from '@/app/App';
import { services } from '@/services/service-registry';

describe('Cortex LMS — Serviços Reais Supabase e Fluxos de Produção', () => {
  beforeEach(() => {
    harness.reset();
    harness.seedAccount({
      id: 'uuid-teacher-1',
      name: 'Prof. Rafael Mendes',
      email: 'rafael@cortex.edu.br',
      password: 'StrongPassword#1',
      role: 'teacher',
      title: 'Arquiteto de Software Sênior',
    });
    harness.seedAccount({
      id: 'uuid-admin-1',
      name: 'Helena Costa',
      email: 'helena@cortex.edu.br',
      password: 'AdminPassword#1',
      role: 'admin',
    });
    harness.seedAccount({
      id: 'uuid-suspended-1',
      name: 'Usuário Suspenso',
      email: 'suspenso@cortex.edu.br',
      password: 'SuspendedPassword#1',
      role: 'student',
      status: 'suspended',
    });
  });

  it('registra novo aluno com sua senha real, valida credenciais no login e bloqueia conta suspensa', async () => {
    const reg = await services.auth.registerUser({
      name: 'Ana Clara',
      email: 'ana@cortex.edu.br',
      password: 'MinhaSenhaSegura!2026',
      role: 'student',
    });

    expect(reg.requiresEmailConfirmation).toBe(false);
    expect(reg.session?.role).toBe('student');

    await services.auth.logout();

    // Rejeita senha incorreta
    await expect(
      services.auth.loginWithCredentials('ana@cortex.edu.br', 'senha-errada'),
    ).rejects.toThrow('E-mail ou senha incorretos.');

    // Aceita a senha real cadastrada pelo usuario
    const loggedIn = await services.auth.loginWithCredentials(
      'ana@cortex.edu.br',
      'MinhaSenhaSegura!2026',
    );
    expect(loggedIn.email).toBe('ana@cortex.edu.br');
    expect(loggedIn.role).toBe('student');

    await services.auth.logout();

    // Bloqueia conta suspensa
    await expect(
      services.auth.loginWithCredentials('suspenso@cortex.edu.br', 'SuspendedPassword#1'),
    ).rejects.toThrow(/suspensa/i);
  });

  it('executa fluxo completo: professor cria e publica curso, perfil docente público hidrata, aluno se matricula, conclui aulas e ganha badges', async () => {
    const teacherSession = await services.auth.loginWithCredentials(
      'rafael@cortex.edu.br',
      'StrongPassword#1',
    );

    const created = await services.courses.createCourse(teacherSession.activeUserId, {
      title: 'Arquitetura Escalável em Produção',
      subtitle: 'Contratos tipados, segurança RLS e deploy contínuo.',
      description: 'Formação prática completa sobre engenharia de aplicações modernas.',
      categoryId: 'cat-arch',
      level: 'intermediate',
      estimatedHours: 12,
      thumbnailAccent: 'purple',
      objectives: ['Aplicar RLS com segurança'],
      requirements: ['TypeScript intermediário'],
    });
    expect(created.status).toBe('draft');

    // Impede publicar curso sem modulo/aula
    await expect(
      services.courses.updateCourseStatus(created.id, 'published'),
    ).rejects.toThrow(/pelo menos 1 módulo e 1 aula/i);

    const mod = await services.courses.createModule(created.id, { title: 'Módulo 1' });
    const les = await services.courses.createLesson(mod.id, {
      title: ' Seguranca em Banco PostgreSQL',
      summary: 'Políticas em nível de linha',
      contentType: 'mixed',
      durationMinutes: 20,
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      textContent: '## Row Level Security\n\nIsolamento real no banco.',
      isPreviewFree: true,
    });

    await services.courses.updateCourseStatus(created.id, 'published');

    const publicList = await services.courses.listPublicCourses({ search: 'Escalável' });
    expect(publicList).toHaveLength(1);

    // Aluno cria conta, matricula-se, conclui aula e desbloqueia badges
    await services.auth.logout();
    const { session: studentSession } = await services.auth.registerUser({
      name: 'Lucas Estudante',
      email: 'lucas@cortex.edu.br',
      password: 'LucasPassword#2026',
      role: 'student',
    });
    expect(studentSession).not.toBeNull();

    const enrollment = await services.enrollments.enrollStudent(
      studentSession!.activeUserId,
      created.id,
    );
    expect(enrollment.status).toBe('active');

    // Perfil publico do professor reflete curso publicado e aluno matriculado
    const teacherPublic = await services.users.getPublicTeacherProfile('uuid-teacher-1');
    expect(teacherPublic).not.toBeNull();
    expect(teacherPublic?.totalPublishedCourses).toBe(1);
    expect(teacherPublic?.totalStudents).toBe(1);

    const completion = await services.progress.toggleLessonCompletion(
      studentSession!.activeUserId,
      created.id,
      les.id,
      true,
    );
    expect(completion.progress.percentage).toBe(100);
    expect(completion.courseJustCompleted).toBe(true);
    expect(completion.newlyUnlockedBadges.map((b) => b.id)).toEqual(
      expect.arrayContaining(['badge-first-step', 'badge-first-course']),
    );

    // Cancelamento e re-matricula preservando integridade da chave primaria
    await services.enrollments.cancelEnrollment(enrollment.id);
    const reEnrolled = await services.enrollments.enrollStudent(
      studentSession!.activeUserId,
      created.id,
    );
    expect(reEnrolled.id).toBe(enrollment.id);
    expect(reEnrolled.status).toBe('active');
  });

  it('valida e envia arquivos reais no SupabaseFileService e registra logs administrativos', async () => {
    const invalid = services.files.validateFile({
      name: 'executavel.exe',
      size: 1024,
      type: 'application/octet-stream',
    });
    expect(invalid.isValid).toBe(false);

    const validPdf = new File(['%PDF-1.4 conteudo'], 'apostila-rls.pdf', {
      type: 'application/pdf',
    });
    const uploaded = await services.files.uploadMaterialFile({
      name: validPdf.name,
      size: validPdf.size,
      type: validPdf.type,
      file: validPdf,
    });
    expect(uploaded.publicUrl).toContain('apostila-rls.pdf');

    await services.auth.loginWithCredentials('helena@cortex.edu.br', 'AdminPassword#1');
    const newUser = await services.users.createUser({
      name: 'Profa. Marina',
      email: 'marina@cortex.edu.br',
      password: 'MarinaPassword#1',
      role: 'teacher',
      title: 'Especialista em Design Systems',
    });
    expect(newUser.role).toBe('teacher');

    const logs = await services.users.listAuditLogs();
    expect(logs.some((l) => l.action === 'USER_CREATED')).toBe(true);
  });
});

describe('Cortex LMS — Interface de Produção (Sem Modo Demo)', () => {
  beforeEach(() => {
    harness.reset();
    harness.seedAccount({
      id: 'uuid-student-ui',
      name: 'Lucas Ferreira',
      email: 'lucas@cortex.edu.br',
      password: 'StudentPassword#1',
      role: 'student',
    });
  });

  it('renderiza a vitrine oficial sem nenhum banner de demonstracao e retorna 404 para /demo', async () => {
    window.history.pushState({}, '', '/');
    const { unmount } = render(<App />);

    expect(screen.getAllByRole('img', { name: 'Cortex' }).length).toBeGreaterThan(0);
    expect(
      screen.queryByText(/MODO DE DEMONSTRAÇÃO/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Central Demo/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Arquitetura de Software')).toBeInTheDocument();
    });

    unmount();

    // Rota antiga /demo foi eliminada e cai em 404
    window.history.pushState({}, '', '/demo');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/404 — Página não encontrada/i)).toBeInTheDocument();
    });
  });

  it('protege rotas administrativas redirecionando Aluno autenticado para Acesso Restrito', async () => {
    await services.auth.loginWithCredentials('lucas@cortex.edu.br', 'StudentPassword#1');
    window.history.pushState({}, '', '/admin');

    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/acesso-negado');
      expect(screen.getByText(/Acesso Restrito/i)).toBeInTheDocument();
    });
  });

  it('valida campos obrigatorios no formulario de contato', async () => {
    window.history.pushState({}, '', '/contato');
    render(<App />);

    const submitBtn = screen.getByRole('button', { name: 'Enviar Mensagem' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Nome é obrigatório.')).toBeInTheDocument();
      expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    });
  });
});
