import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '@/app/App';
import { demoSimulationControls, services } from '@/services/service-registry';

describe('Cortex Etapa 1 — Servicos Mock e Fluxos Integrados', () => {
  it('permite que o professor crie e publique um curso e o aluno conclua aulas e desbloqueie badge', async () => {
    demoSimulationControls.resetDemoDatabase();

    // 1. Professor cria curso, modulo, aula e publica
    const teacherSession = await services.auth.loginAsDemoRole('teacher', 'user-teacher-1');
    expect(teacherSession.role).toBe('teacher');

    const created = await services.courses.createCourse(teacherSession.activeUserId, {
      title: 'Sabedoria em Sistemas Tipados',
      subtitle: 'Curso de teste integrado',
      description: 'Descricao completa do curso criado na demonstracao.',
      categoryId: 'cat-arch',
      level: 'intermediate',
      estimatedHours: 6,
      thumbnailAccent: 'purple',
      objectives: ['Aprender contratos'],
      requirements: ['TypeScript basico'],
    });
    expect(created.status).toBe('draft');

    // Ainda nao aparece no catalogo publico enquanto rascunho
    const publicBefore = await services.courses.listPublicCourses({ search: 'Sabedoria em Sistemas' });
    expect(publicBefore).toHaveLength(0);

    const mod = await services.courses.createModule(created.id, { title: 'Modulo Unico' });
    const les = await services.courses.createLesson(mod.id, {
      title: 'Aula Inaugural',
      summary: 'Resumo da aula',
      contentType: 'text',
      durationMinutes: 10,
      textContent: '# Ola Cortex',
      isPreviewFree: true,
    });

    await services.courses.updateCourseStatus(created.id, 'published');
    const publicAfter = await services.courses.listPublicCourses({ search: 'Sabedoria em Sistemas' });
    expect(publicAfter).toHaveLength(1);

    // 2. Aluno matricula-se no curso recem-publicado e conclui a aula
    const studentSession = await services.auth.loginAsDemoRole('student', 'user-student-1');
    await services.enrollments.enrollStudent(studentSession.activeUserId, created.id);
    const completion = await services.progress.toggleLessonCompletion(
      studentSession.activeUserId,
      created.id,
      les.id,
      true,
    );
    expect(completion.progress.percentage).toBe(100);
    expect(completion.courseJustCompleted).toBe(true);

    // 3. Aluno conclui a 4a aula pendente do curso React Arch e desbloqueia badge especifico
    const badgeResult = await services.progress.toggleLessonCompletion(
      studentSession.activeUserId,
      'course-react-arch',
      'les-react-4',
      true,
    );
    expect(badgeResult.progress.percentage).toBe(100);
    expect(badgeResult.newlyUnlockedBadges.some((b) => b.id === 'badge-frontend-architect')).toBe(
      true,
    );
  });

  it('valida arquivos locais corretamente no MockFileService sem enviar a servidor real', async () => {
    const invalid = services.files.validateFile({
      name: 'script-suspeito.exe',
      size: 1024,
      type: 'application/octet-stream',
    });
    expect(invalid.isValid).toBe(false);

    const valid = services.files.validateFile({
      name: 'guia-cortex.pdf',
      size: 2048,
      type: 'application/pdf',
    });
    expect(valid.isValid).toBe(true);
  });
});

describe('Cortex Etapa 1 — Interface, Identidade Visual e Controle Visual de Perfis', () => {
  it('renderiza o wordmark Cortex, o aviso obrigatorio de demonstracao e valida acesso por perfil', async () => {
    demoSimulationControls.resetDemoDatabase();
    window.history.pushState({}, '', '/');

    render(<App />);

    // Verifica logotipo SVG exclusivo e banner obrigatorio
    expect(screen.getAllByRole('img', { name: 'Cortex' }).length).toBeGreaterThan(0);
    expect(
      screen.getByText('MODO DE DEMONSTRAÇÃO - DADOS NÃO PERSISTIDOS NO BACKEND'),
    ).toBeInTheDocument();

    // Aguarda vitrine publica carregar cursos
    await waitFor(() => {
      expect(
        screen.getByText('Arquitetura Frontend Escalável com React 19 e TypeScript'),
      ).toBeInTheDocument();
    });

    // Alterna para perfil Aluno via botao rapido do banner
    const alunoBtn = screen.getByRole('button', { name: 'Aluno' });
    fireEvent.click(alunoBtn);

    await waitFor(
      () => {
        expect(window.location.pathname).toBe('/aluno');
        expect(screen.getByText(/Olá, Lucas Ferreira/i)).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
  });

  it('bloqueia visualmente rota administrativa quando logado como Aluno e exibe Acesso Negado', async () => {
    demoSimulationControls.resetDemoDatabase();
    await services.auth.loginAsDemoRole('student', 'user-student-1');
    window.history.pushState({}, '', '/admin');

    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/acesso-negado');
      expect(screen.getByText(/Acesso Negado/i)).toBeInTheDocument();
    });
  });

  it('exibe validacao local ao submeter formulario de contato vazio', async () => {
    demoSimulationControls.resetDemoDatabase();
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
