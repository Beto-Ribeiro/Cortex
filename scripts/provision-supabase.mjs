import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'CortexDemo@2026';

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error(
    'Defina SUPABASE_URL e SUPABASE_SECRET_KEY nas variaveis de ambiente antes de executar.',
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_USERS = [
  {
    legacyId: 'user-admin-1',
    name: 'Helena Costa [Admin Demo]',
    email: 'admin@demo.local',
    role: 'admin',
    status: 'active',
    title: 'Diretora de Governança Acadêmica',
    bio: 'Conta administrativa com acesso integral a usuários, catálogo, moderação e logs.',
    avatar_label: 'HC',
    specialty: 'Governança & Operações Educacionais',
  },
  {
    legacyId: 'user-teacher-1',
    name: 'Prof. Rafael Mendes [Demo]',
    email: 'professor@demo.local',
    role: 'teacher',
    status: 'active',
    title: 'Arquiteto de Software Sênior',
    bio: 'Especialista em React 19, TypeScript, arquitetura escalável e engenharia de frontend.',
    avatar_label: 'RM',
    specialty: 'Arquitetura Frontend & Algoritmos',
  },
  {
    legacyId: 'user-teacher-2',
    name: 'Profa. Marina Silva [Demo]',
    email: 'marina.docente@demo.local',
    role: 'teacher',
    status: 'active',
    title: 'Líder de Design Systems & Acessibilidade',
    bio: 'Pesquisadora de sistemas de design, tokens semânticos, tipografia e usabilidade inclusiva.',
    avatar_label: 'MS',
    specialty: 'Design Systems & UX Research',
  },
  {
    legacyId: 'user-teacher-3',
    name: 'Prof. Carlos Eduardo [Demo]',
    email: 'carlos.docente@demo.local',
    role: 'teacher',
    status: 'active',
    title: 'Pesquisador em IA Aplicada e Ciência de Dados',
    bio: 'Atua na intersecção entre engenharia de software, raciocínio simbólico e modelos generativos.',
    avatar_label: 'CE',
    specialty: 'Inteligência Artificial & Lógica',
  },
  {
    legacyId: 'user-student-1',
    name: 'Lucas Ferreira [Aluno Demo]',
    email: 'aluno@demo.local',
    role: 'student',
    status: 'active',
    title: 'Desenvolvedor em Formação',
    bio: 'Aluno principal: possui cursos com 100%, 75%, 25% e 0% de progresso.',
    avatar_label: 'LF',
    specialty: 'Engenharia Frontend',
  },
  {
    legacyId: 'user-student-2',
    name: 'Beatriz Santos [Demo]',
    email: 'beatriz.aluna@demo.local',
    role: 'student',
    status: 'active',
    title: 'Product Designer',
    bio: 'Aluna avançada com múltiplos cursos finalizados e conquistas desbloqueadas.',
    avatar_label: 'BS',
    specialty: 'Design & Produto',
  },
  {
    legacyId: 'user-student-3',
    name: 'Gabriel Oliveira [Demo]',
    email: 'gabriel.aluno@demo.local',
    role: 'student',
    status: 'active',
    title: 'Estudante de Computação',
    bio: 'Aluno iniciante com uma matrícula recém-iniciada.',
    avatar_label: 'GO',
    specialty: 'Algoritmos',
  },
  {
    legacyId: 'user-student-4',
    name: 'Camila Souza [Demo Sem Matrículas]',
    email: 'camila.aluna@demo.local',
    role: 'student',
    status: 'active',
    title: 'Visitante Recém-Cadastrada',
    bio: 'Perfil sem matrículas para testar estados vazios.',
    avatar_label: 'CS',
  },
  {
    legacyId: 'user-student-5',
    name: 'Diego Almeida [Demo Suspenso]',
    email: 'diego.aluno@demo.local',
    role: 'student',
    status: 'suspended',
    title: 'Conta Suspensa (Teste Admin)',
    bio: 'Conta em estado suspenso para validar moderação e filtros administrativos.',
    avatar_label: 'DA',
  },
];

async function ensureBuckets() {
  const buckets = ['course-materials', 'course-thumbnails', 'avatars'];
  const { data: existing, error } = await supabase.storage.listBuckets();
  if (error) {
    console.error('Erro ao listar buckets:', error.message);
    return;
  }
  const existingNames = new Set((existing ?? []).map((b) => b.name));
  for (const name of buckets) {
    if (existingNames.has(name)) {
      console.log(`[Storage] Bucket "${name}" já existe.`);
      continue;
    }
    const { error: createErr } = await supabase.storage.createBucket(name, {
      public: true,
      fileSizeLimit: 26214400, // 25 MB
    });
    if (createErr) {
      console.error(`[Storage] Erro ao criar bucket "${name}":`, createErr.message);
    } else {
      console.log(`[Storage] Bucket "${name}" criado.`);
    }
  }
}

async function ensureAuthUsers() {
  const { data: listed, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 100,
  });
  if (listErr) {
    throw new Error(`Erro ao listar usuários Auth: ${listErr.message}`);
  }
  const byEmail = new Map((listed.users ?? []).map((u) => [u.email?.toLowerCase(), u]));
  const idMap = new Map();

  for (const u of DEMO_USERS) {
    const existing = byEmail.get(u.email.toLowerCase());
    if (existing) {
      idMap.set(u.legacyId, existing.id);
      console.log(`[Auth] Usuário "${u.email}" já existe (${existing.id}).`);
      continue;
    }
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: {
        name: u.name,
        role: u.role,
        status: u.status,
        title: u.title,
        bio: u.bio,
        avatar_label: u.avatar_label,
        specialty: u.specialty,
      },
    });
    if (error || !data.user) {
      console.error(`[Auth] Erro ao criar "${u.email}":`, error?.message);
    } else {
      idMap.set(u.legacyId, data.user.id);
      console.log(`[Auth] Usuário "${u.email}" criado (${data.user.id}).`);
    }
  }
  return idMap;
}

async function seedDatabaseIfSchemaReady(idMap) {
  const { error: probeError } = await supabase.from('courses').select('id').limit(1);
  if (probeError) {
    console.log(
      '[DB] Tabelas PostgreSQL ainda não aplicadas no banco:',
      probeError.message,
    );
    console.log(
      '[DB] Execute a migração supabase/migrations/20261130000001_cortex_schema_rls_and_seed.sql no SQL Editor do Supabase (ou via MCP) e rode este script novamente.',
    );
    return false;
  }

  for (const u of DEMO_USERS) {
    const realId = idMap.get(u.legacyId);
    if (!realId) continue;
    await supabase.from('profiles').upsert({
      id: realId,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      title: u.title ?? null,
      bio: u.bio ?? null,
      avatar_label: u.avatar_label,
      specialty: u.specialty ?? null,
    });
  }

  const t1 = idMap.get('user-teacher-1');
  const t2 = idMap.get('user-teacher-2');
  const t3 = idMap.get('user-teacher-3');
  const s1 = idMap.get('user-student-1');
  const s2 = idMap.get('user-student-2');
  const s3 = idMap.get('user-student-3');
  const adm = idMap.get('user-admin-1');

  if (!t1 || !t2 || !t3 || !s1) {
    console.warn('[DB] IDs de usuários incompletos para seed relacional.');
    return false;
  }

  await supabase.from('courses').upsert([
    {
      id: 'course-react-arch',
      slug: 'arquitetura-frontend-escalavel-react-19',
      title: 'Arquitetura Frontend Escalável com React 19 e TypeScript',
      subtitle: 'Separação de camadas, contratos de serviço e evolução segura para Supabase.',
      description: 'Curso completo sobre como estruturar aplicações React 19 modernas utilizando inversão de dependência, contratos TypeScript desacoplados e design systems baseados em tokens.',
      category_id: 'cat-arch',
      teacher_id: t1,
      level: 'intermediate',
      status: 'published',
      estimated_hours: 14,
      thumbnail_accent: 'purple',
      objectives: [
        'Separar páginas visuais de fontes de dados por meio de contratos TypeScript.',
        'Estruturar hooks de aplicação testáveis e previsíveis.',
        'Tratar estados de carregamento, vazio, erro e indisponibilidade.',
      ],
      requirements: ['Conhecimento básico de TypeScript e React.'],
      badge_id: 'badge-frontend-architect',
    },
    {
      id: 'course-design-systems',
      slug: 'design-systems-tokens-e-acessibilidade',
      title: 'Design Systems na Prática com Tokens e Acessibilidade',
      subtitle: 'Construa interfaces consistentes, responsivas desde 320px e acessíveis por teclado.',
      description: 'Aprenda a governar tokens semânticos de cor, tipografia e espaçamento em temas escuros e claros.',
      category_id: 'cat-design',
      teacher_id: t2,
      level: 'beginner',
      status: 'published',
      estimated_hours: 10,
      thumbnail_accent: 'teal',
      objectives: ['Dominar tokens semânticos em CSS e StyleX.', 'Aplicar padrões WAI-ARIA.'],
      requirements: ['Noções básicas de HTML e CSS.'],
      badge_id: 'badge-design-master',
    },
    {
      id: 'course-algorithms',
      slug: 'algoritmos-e-estruturas-do-conhecimento',
      title: 'Algoritmos e Estruturas do Conhecimento',
      subtitle: 'Grafos, árvores de decisão e complexidade aplicados à engenharia cotidiana.',
      description: 'Estruturas de dados essenciais, análise assintótica e modelagem de grafos.',
      category_id: 'cat-cs',
      teacher_id: t1,
      level: 'beginner',
      status: 'published',
      estimated_hours: 18,
      thumbnail_accent: 'blue',
      objectives: ['Analisar complexidade de tempo e espaço.'],
      requirements: ['Lógica de programação básica.'],
    },
    {
      id: 'course-ai-prompts',
      slug: 'engenharia-de-prompt-e-sistemas-cognitivos',
      title: 'Engenharia de Prompt e Sistemas Cognitivos',
      subtitle: 'Projete fluxos confiáveis com LLMs, avaliação estruturada e raciocínio verificável.',
      description: 'Técnicas avançadas de especificação, grounding em documentos e avaliação determinística.',
      category_id: 'cat-ai',
      teacher_id: t3,
      level: 'advanced',
      status: 'published',
      estimated_hours: 12,
      thumbnail_accent: 'cyan',
      objectives: ['Estruturar contratos de saída tipados para agentes.'],
      requirements: ['Experiência prévia com APIs REST.'],
      badge_id: 'badge-ai-pioneer',
    },
    {
      id: 'course-ux-research',
      slug: 'ux-research-e-testes-de-usabilidade',
      title: 'UX Research e Testes de Usabilidade Remotos',
      subtitle: 'Valide hipóteses de produto antes de escrever linhas complexas de infraestrutura.',
      description: 'Métodos práticos de entrevistas qualitativas e testes moderados.',
      category_id: 'cat-design',
      teacher_id: t2,
      level: 'intermediate',
      status: 'published',
      estimated_hours: 8,
      thumbnail_accent: 'pink',
      objectives: ['Elaborar roteiros de teste sem vieses.'],
      requirements: ['Interesse em experiência do usuário.'],
    },
    {
      id: 'course-testing-patterns',
      slug: 'padroes-de-testes-automatizados-frontend',
      title: 'Padrões de Testes Automatizados no Frontend',
      subtitle: 'Testes de unidade, integração de fluxos e acessibilidade com Vitest e Testing Library.',
      description: 'Escreva testes resilientes focados no comportamento do usuário.',
      category_id: 'cat-qa',
      teacher_id: t1,
      level: 'intermediate',
      status: 'published',
      estimated_hours: 9,
      thumbnail_accent: 'green',
      objectives: ['Testar contratos de serviço e regras de negócio isoladas.'],
      requirements: ['Conhecimentos básicos de React.'],
    },
    {
      id: 'course-microfrontends-draft',
      slug: 'microfrontends-e-observabilidade-em-producao',
      title: 'Microfrontends e Observabilidade em Produção',
      subtitle: 'Curso em elaboração (Rascunho) — visível apenas para o professor autor e administradores.',
      description: 'Arquitetura de composição distribuída e telemetria ponta a ponta.',
      category_id: 'cat-arch',
      teacher_id: t1,
      level: 'advanced',
      status: 'draft',
      estimated_hours: 16,
      thumbnail_accent: 'orange',
      objectives: ['Avaliar quando adotar microfrontends.'],
      requirements: ['Experiência sólida em arquitetura web.'],
      moderation_note: 'Aguardando inclusão do módulo prático 2 antes da publicação.',
    },
    {
      id: 'course-legacy-archived',
      slug: 'introducao-web-classica-edicao-2023',
      title: 'Introdução ao Desenvolvimento Web Clássico (Edição 2023)',
      subtitle: 'Curso arquivado para histórico e moderação administrativa.',
      description: 'Material histórico sobre fundamentos da web semântica.',
      category_id: 'cat-logic',
      teacher_id: t3,
      level: 'beginner',
      status: 'archived',
      estimated_hours: 6,
      thumbnail_accent: 'gray',
      objectives: ['Compreender a evolução da web semântica.'],
      requirements: ['Nenhum requisito prévio.'],
      moderation_note: 'Arquivado após substituição pelas trilhas atualizadas de 2026.',
    },
  ]);

  await supabase.from('modules').upsert([
    { id: 'mod-react-1', course_id: 'course-react-arch', title: 'Módulo 1: Fundamentos da Arquitetura em Camadas', description: 'Desacoplando UI de serviços.', sort_order: 1 },
    { id: 'mod-react-2', course_id: 'course-react-arch', title: 'Módulo 2: Contratos, Estados e Evolução', description: 'Integração limpa com Supabase.', sort_order: 2 },
    { id: 'mod-ds-1', course_id: 'course-design-systems', title: 'Módulo 1: Tokens Semânticos e Temas', description: 'Cores, superfícies e tipografia Gothic.', sort_order: 1 },
    { id: 'mod-ds-2', course_id: 'course-design-systems', title: 'Módulo 2: Acessibilidade e Responsividade Real', description: 'Teclado e layouts a partir de 320px.', sort_order: 2 },
    { id: 'mod-alg-1', course_id: 'course-algorithms', title: 'Módulo 1: Complexidade e Estruturas Lineares', sort_order: 1 },
    { id: 'mod-alg-2', course_id: 'course-algorithms', title: 'Módulo 2: Árvores e Grafos', sort_order: 2 },
    { id: 'mod-ai-1', course_id: 'course-ai-prompts', title: 'Módulo 1: Arquitetura de Prompts e Contexto', sort_order: 1 },
    { id: 'mod-ux-1', course_id: 'course-ux-research', title: 'Módulo 1: Planejamento de Pesquisa e Testes', sort_order: 1 },
    { id: 'mod-qa-1', course_id: 'course-testing-patterns', title: 'Módulo 1: Pirâmide de Testes Moderna', sort_order: 1 },
    { id: 'mod-mf-1', course_id: 'course-microfrontends-draft', title: 'Módulo 1: Fronteiras de Domínio (Rascunho)', sort_order: 1 },
    { id: 'mod-leg-1', course_id: 'course-legacy-archived', title: 'Módulo 1: História da Web Semântica', sort_order: 1 },
  ]);

  await supabase.from('lessons').upsert([
    { id: 'les-react-1', module_id: 'mod-react-1', course_id: 'course-react-arch', title: 'Por que separar UI de infraestrutura?', summary: 'Introdução ao padrão Página -> Hook -> Contrato.', sort_order: 1, content_type: 'video', duration_minutes: 18, video_url: 'demo://cortex-stream/react-arch-01', text_content: 'Nesta aula exploramos como manter componentes visuais agnósticos à origem dos dados.', is_preview_free: true, is_unavailable: false },
    { id: 'les-react-2', module_id: 'mod-react-1', course_id: 'course-react-arch', title: 'Definindo Contratos TypeScript Resilientes', summary: 'Guia textual completo com interfaces de serviço.', sort_order: 2, content_type: 'text', duration_minutes: 15, text_content: '## Contratos como Fronteira Arquitetural\n\nNa Etapa 2, trocamos as implementações Mock pelas implementações Supabase sem alterar nenhuma página.', is_preview_free: true, is_unavailable: false },
    { id: 'les-react-3', module_id: 'mod-react-2', course_id: 'course-react-arch', title: 'Kit de Arquitetura e Checklist de Migração', summary: 'Material para download.', sort_order: 1, content_type: 'file', duration_minutes: 12, text_content: 'Baixe o checklist de revisão arquitetural.', is_preview_free: false, is_unavailable: false },
    { id: 'les-react-4', module_id: 'mod-react-2', course_id: 'course-react-arch', title: 'Estados de Loading, Empty, Error e Conteúdo Indisponível', summary: 'Aula mista — conclua esta aula para liberar o Badge!', sort_order: 2, content_type: 'mixed', duration_minutes: 25, video_url: 'demo://cortex-stream/react-arch-04', text_content: '## Projetando Interfaces à Prova de Falhas\n\nConclua esta última aula para conquistar o badge **Arquiteto do Córtex**!', is_preview_free: false, is_unavailable: false },
    { id: 'les-ds-1', module_id: 'mod-ds-1', course_id: 'course-design-systems', title: 'Anatomia de um Design Token Semântico', summary: 'Tokens primitivos vs semânticos.', sort_order: 1, content_type: 'video', duration_minutes: 20, video_url: 'demo://cortex-stream/ds-01', is_preview_free: true, is_unavailable: false },
    { id: 'les-ds-2', module_id: 'mod-ds-1', course_id: 'course-design-systems', title: 'Temas Escuros Atmosféricos e Contraste WCAG', summary: 'Superfícies, bordas e legibilidade.', sort_order: 2, content_type: 'text', duration_minutes: 16, text_content: '## Contraste em Temas Escuros\n\nCamadas sutis no tema **Astryx Gothic**.', is_preview_free: false, is_unavailable: false },
    { id: 'les-ds-3', module_id: 'mod-ds-2', course_id: 'course-design-systems', title: 'Navegação por Teclado e Foco Visível', summary: 'Padrões WAI-ARIA.', sort_order: 1, content_type: 'mixed', duration_minutes: 22, video_url: 'demo://cortex-stream/ds-03', text_content: 'Atalhos e armadilha de foco em modais.', is_preview_free: false, is_unavailable: false },
    { id: 'les-ds-4', module_id: 'mod-ds-2', course_id: 'course-design-systems', title: 'Auditoria Responsiva a partir de 320px', summary: 'Checklist para layouts fluidos.', sort_order: 2, content_type: 'file', duration_minutes: 14, text_content: 'Material anexo para auditoria.', is_preview_free: false, is_unavailable: false },
    { id: 'les-alg-1', module_id: 'mod-alg-1', course_id: 'course-algorithms', title: 'Notação Big-O sem Mistérios', summary: 'Crescimento assintótico.', sort_order: 1, content_type: 'video', duration_minutes: 24, video_url: 'demo://cortex-stream/alg-01', is_preview_free: true, is_unavailable: false },
    { id: 'les-alg-2', module_id: 'mod-alg-1', course_id: 'course-algorithms', title: 'Listas, Pilhas e Filas na Prática', summary: 'Estruturas lineares.', sort_order: 2, content_type: 'text', duration_minutes: 18, text_content: 'Estruturas lineares aplicadas.', is_preview_free: false, is_unavailable: false },
    { id: 'les-alg-3', module_id: 'mod-alg-2', course_id: 'course-algorithms', title: 'Árvores de Busca e Balanceamento', summary: 'Índices B+.', sort_order: 1, content_type: 'mixed', duration_minutes: 28, video_url: 'demo://cortex-stream/alg-03', text_content: 'Rotações em árvores.', is_preview_free: false, is_unavailable: false },
    { id: 'les-alg-4', module_id: 'mod-alg-2', course_id: 'course-algorithms', title: 'Grafos e Trilhas de Aprendizagem', summary: 'DAGs aplicados.', sort_order: 2, content_type: 'text', duration_minutes: 20, text_content: 'Ordenação topológica.', is_preview_free: false, is_unavailable: false },
    { id: 'les-ai-1', module_id: 'mod-ai-1', course_id: 'course-ai-prompts', title: 'Especificação Clara e Contratos de Saída', summary: 'Reduzindo ambiguidade.', sort_order: 1, content_type: 'video', duration_minutes: 22, video_url: 'demo://cortex-stream/ai-01', is_preview_free: true, is_unavailable: false },
    { id: 'les-ai-2', module_id: 'mod-ai-1', course_id: 'course-ai-prompts', title: 'Grounding e Verificação Baseada em Evidências', summary: 'Evitando alucinações.', sort_order: 2, content_type: 'text', duration_minutes: 19, text_content: 'Validação cruzada.', is_preview_free: false, is_unavailable: false },
    { id: 'les-ai-3', module_id: 'mod-ai-1', course_id: 'course-ai-prompts', title: 'Caderno de Experimentos e Métricas', summary: 'Guia de avaliação.', sort_order: 3, content_type: 'file', duration_minutes: 15, is_preview_free: false, is_unavailable: false },
    { id: 'les-ux-1', module_id: 'mod-ux-1', course_id: 'course-ux-research', title: 'Definindo Perguntas de Pesquisa sem Viés', summary: 'Entrevistas qualitativas.', sort_order: 1, content_type: 'video', duration_minutes: 16, video_url: 'demo://cortex-stream/ux-01', is_preview_free: true, is_unavailable: false },
    { id: 'les-ux-2', module_id: 'mod-ux-1', course_id: 'course-ux-research', title: 'Gravação de Sessão Moderada (Recurso em Manutenção)', summary: 'Estado de conteúdo indisponível.', sort_order: 2, content_type: 'video', duration_minutes: 25, is_preview_free: false, is_unavailable: true, unavailable_reason: 'Mídia marcada como temporariamente indisponível para validar fallback resiliente.' },
    { id: 'les-ux-3', module_id: 'mod-ux-1', course_id: 'course-ux-research', title: 'Relatório de Síntese e Priorização', summary: 'Impacto vs frequência.', sort_order: 3, content_type: 'text', duration_minutes: 14, text_content: 'Matriz de síntese.', is_preview_free: false, is_unavailable: false },
    { id: 'les-qa-1', module_id: 'mod-qa-1', course_id: 'course-testing-patterns', title: 'Testando Contratos de Serviço e Mocks', summary: 'Contratos isolados.', sort_order: 1, content_type: 'text', duration_minutes: 18, text_content: 'Testes de contrato.', is_preview_free: true, is_unavailable: false },
    { id: 'les-qa-2', module_id: 'mod-qa-1', course_id: 'course-testing-patterns', title: 'Testando Formulários e Estados de Erro no React 19', summary: 'Boas práticas com Testing Library.', sort_order: 2, content_type: 'mixed', duration_minutes: 20, video_url: 'demo://cortex-stream/qa-02', text_content: 'Sempre selecione inputs pelos seus labels acessíveis.', is_preview_free: false, is_unavailable: false },
    { id: 'les-mf-1', module_id: 'mod-mf-1', course_id: 'course-microfrontends-draft', title: 'Mapeando Contextos Delimitados (Rascunho)', summary: 'Aula inicial em rascunho.', sort_order: 1, content_type: 'text', duration_minutes: 15, text_content: 'Conteúdo em elaboração.', is_preview_free: false, is_unavailable: false },
    { id: 'les-leg-1', module_id: 'mod-leg-1', course_id: 'course-legacy-archived', title: 'Introdução ao HTML Semântico (Arquivo 2023)', summary: 'Aula histórica arquivada.', sort_order: 1, content_type: 'text', duration_minutes: 12, text_content: 'Conteúdo histórico.', is_preview_free: true, is_unavailable: false },
  ]);

  await supabase.from('course_materials').upsert([
    { id: 'mat-react-1', lesson_id: 'les-react-1', title: 'Diagrama de Camadas Frontend (PDF)', filename: 'diagrama-camadas-cortex.pdf', mime_type: 'application/pdf', size_bytes: 1450000 },
    { id: 'mat-react-2', lesson_id: 'les-react-3', title: 'Checklist de Desacoplamento Etapa 1 -> Etapa 2', filename: 'checklist-arquitetura-cortex.md', mime_type: 'text/markdown', size_bytes: 48200 },
    { id: 'mat-react-3', lesson_id: 'les-react-4', title: 'Matriz de Estados de UI (Guia Rápido)', filename: 'matriz-estados-ui.pdf', mime_type: 'application/pdf', size_bytes: 980000 },
    { id: 'mat-ds-1', lesson_id: 'les-ds-3', title: 'Guia de Atalhos WAI-ARIA', filename: 'guia-wai-aria-teclado.pdf', mime_type: 'application/pdf', size_bytes: 620000 },
    { id: 'mat-ds-2', lesson_id: 'les-ds-4', title: 'Planilha de Auditoria 320px', filename: 'auditoria-responsiva-320px.pdf', mime_type: 'application/pdf', size_bytes: 510000 },
    { id: 'mat-ai-1', lesson_id: 'les-ai-3', title: 'Template de Avaliação Cognitiva', filename: 'template-evals-cortex.pdf', mime_type: 'application/pdf', size_bytes: 740000 },
  ]);

  await supabase.from('enrollments').upsert([
    { id: 'enr-1', student_id: s1, course_id: 'course-design-systems', status: 'completed', enrolled_at: '2026-09-05T10:00:00Z', completed_at: '2026-11-10T16:30:00Z', last_accessed_lesson_id: 'les-ds-4', last_accessed_at: '2026-11-10T16:30:00Z' },
    { id: 'enr-2', student_id: s1, course_id: 'course-react-arch', status: 'active', enrolled_at: '2026-11-01T09:00:00Z', last_accessed_lesson_id: 'les-react-4', last_accessed_at: '2026-11-29T20:15:00Z' },
    { id: 'enr-3', student_id: s1, course_id: 'course-algorithms', status: 'active', enrolled_at: '2026-11-18T14:00:00Z', last_accessed_lesson_id: 'les-alg-2', last_accessed_at: '2026-11-24T11:00:00Z' },
    { id: 'enr-4', student_id: s1, course_id: 'course-testing-patterns', status: 'active', enrolled_at: '2026-11-28T18:00:00Z', last_accessed_lesson_id: 'les-qa-1', last_accessed_at: '2026-11-28T18:00:00Z' },
    ...(s2 ? [
      { id: 'enr-5', student_id: s2, course_id: 'course-design-systems', status: 'completed', enrolled_at: '2026-08-01T10:00:00Z', completed_at: '2026-09-10T10:00:00Z', last_accessed_lesson_id: 'les-ds-4', last_accessed_at: '2026-09-10T10:00:00Z' },
      { id: 'enr-6', student_id: s2, course_id: 'course-ux-research', status: 'completed', enrolled_at: '2026-09-20T10:00:00Z', completed_at: '2026-10-18T10:00:00Z', last_accessed_lesson_id: 'les-ux-3', last_accessed_at: '2026-10-18T10:00:00Z' },
      { id: 'enr-7', student_id: s2, course_id: 'course-react-arch', status: 'active', enrolled_at: '2026-11-05T10:00:00Z', last_accessed_lesson_id: 'les-react-2', last_accessed_at: '2026-11-25T15:00:00Z' },
    ] : []),
    ...(s3 ? [
      { id: 'enr-8', student_id: s3, course_id: 'course-algorithms', status: 'active', enrolled_at: '2026-11-12T10:00:00Z', last_accessed_lesson_id: 'les-alg-2', last_accessed_at: '2026-11-22T15:00:00Z' },
    ] : []),
  ]);

  await supabase.from('lesson_progress').upsert([
    { id: 'lp-1', student_id: s1, course_id: 'course-design-systems', lesson_id: 'les-ds-1', is_completed: true, completed_at: '2026-09-12T10:00:00Z' },
    { id: 'lp-2', student_id: s1, course_id: 'course-design-systems', lesson_id: 'les-ds-2', is_completed: true, completed_at: '2026-09-20T10:00:00Z' },
    { id: 'lp-3', student_id: s1, course_id: 'course-design-systems', lesson_id: 'les-ds-3', is_completed: true, completed_at: '2026-10-15T10:00:00Z' },
    { id: 'lp-4', student_id: s1, course_id: 'course-design-systems', lesson_id: 'les-ds-4', is_completed: true, completed_at: '2026-11-10T16:30:00Z' },
    { id: 'lp-5', student_id: s1, course_id: 'course-react-arch', lesson_id: 'les-react-1', is_completed: true, completed_at: '2026-11-02T19:00:00Z' },
    { id: 'lp-6', student_id: s1, course_id: 'course-react-arch', lesson_id: 'les-react-2', is_completed: true, completed_at: '2026-11-08T20:00:00Z' },
    { id: 'lp-7', student_id: s1, course_id: 'course-react-arch', lesson_id: 'les-react-3', is_completed: true, completed_at: '2026-11-19T21:00:00Z' },
    { id: 'lp-8', student_id: s1, course_id: 'course-algorithms', lesson_id: 'les-alg-1', is_completed: true, completed_at: '2026-11-20T15:00:00Z' },
  ]);

  await supabase.from('user_badges').upsert([
    { id: 'ub-1', user_id: s1, badge_id: 'badge-first-step', awarded_at: '2026-09-12T10:00:00Z', reason: 'Concluiu sua primeira aula na plataforma.' },
    { id: 'ub-2', user_id: s1, badge_id: 'badge-design-master', awarded_at: '2026-11-10T16:30:00Z', reason: 'Concluiu 100% do curso Design Systems.' },
  ]);

  if (adm) {
    await supabase.from('audit_logs').upsert([
      {
        id: 'log-init-1',
        actor_id: adm,
        actor_name: 'Helena Costa [Admin Demo]',
        actor_role: 'admin',
        action: 'SUPABASE_BACKEND_SEEDED',
        target_type: 'settings',
        details: 'Base PostgreSQL populada com cursos, módulos, aulas, matrículas e badges.',
      },
    ]);
  }

  console.log('[DB] Seed relacional concluído no PostgreSQL Supabase!');
  return true;
}

async function main() {
  console.log(`Conectando ao Supabase: ${SUPABASE_URL}`);
  await ensureBuckets();
  const idMap = await ensureAuthUsers();
  await seedDatabaseIfSchemaReady(idMap);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
