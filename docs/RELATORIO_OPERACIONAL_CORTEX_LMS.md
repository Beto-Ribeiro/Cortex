# Relatório Operacional e Documentação Técnica — Cortex LMS

**Plataforma Educacional (Learning Management System)**  
**Versão:** 1.0.0 (Produção)  
**Data:** 01 de dezembro de 2026  

---

## 1. Links Oficiais do Projeto

| Recurso | Endereço |
| :--- | :--- |
| **Aplicação em Produção (Vercel)** | https://cortex-eta-wine.vercel.app |
| **Healthcheck do Backend (API)** | https://cortex-eta-wine.vercel.app/api/health |
| **Repositório Oficial (GitHub)** | https://github.com/Beto-Ribeiro/Cortex |

---

## 2. Visão Geral do Sistema

O **Cortex LMS** é uma plataforma educacional completa desenvolvida para gerenciar trilhas de aprendizagem, cursos modulares, matrículas, progresso de alunos, gamificação por conquistas (badges), upload de materiais didáticos e governança administrativa.

O sistema opera integralmente em **modo de produção**, sem dados simulados ou dependências de demonstração, utilizando:
- **Frontend:** React 19, TypeScript, Vite, React Router v7 e Astryx Design System (`@astryxdesign/core` + `@astryxdesign/theme-gothic`).
- **Backend & Banco de Dados:** Supabase Auth, PostgreSQL com Row Level Security (RLS), Triggers, Funções RPC e Supabase Storage.
- **Hospedagem & Serverless APIs:** Vercel (SPA + Serverless Functions em Node.js).

---

## 3. Arquitetura Operacional

```text
Navegador (React 19 + Astryx Gothic)
  │
  ├──► Contratos de Serviço (src/services/contracts/)
  │      └──► Adaptadores Supabase (src/services/supabase/)
  │             ├──► Supabase Auth (JWT, Login, Cadastro, Recuperação de Senha)
  │             ├──► PostgreSQL + RLS (Cursos, Módulos, Aulas, Matrículas, Progresso, Badges, Logs)
  │             └──► Supabase Storage (Upload e Download de Materiais Complementares)
  │
  └──► Vercel Serverless Functions (/api/*)
         ├──► GET /api/health        (Diagnóstico de conexão e schema SQL)
         └──► POST/PATCH /api/admin/users (Gestão administrativa com SUPABASE_SERVICE_ROLE_KEY)
```

### Camada de Serviços Desacoplada
Todas as páginas consomem exclusivamente contratos tipados em `src/services/contracts/` através de `src/services/service-registry.ts`:
1. `SupabaseAuthService` — Autenticação real, verificação de status ativo/suspenso em `public.profiles`, recuperação e redefinição de senha.
2. `SupabaseUserService` — Gestão de usuários, perfis públicos de professores, logs de auditoria e configurações globais da plataforma.
3. `SupabaseCourseService` — Catálogo público, gestão de cursos, módulos, aulas, reordenação, categorias e fluxo de moderação editorial.
4. `SupabaseEnrollmentService` — Matrículas idempotentes, reativação de matrículas canceladas e controle de matrículas abertas.
5. `SupabaseProgressService` — Cálculo de progresso por curso, horas estudadas, conclusão automática e métricas de professores/administradores.
6. `SupabaseBadgeService` — Avaliação automática de critérios (`first_lesson`, `course_completion`, `courses_count`, `category_mastery`) e concessão manual.
7. `SupabaseFileService` — Validação de arquivos, upload real para o bucket `course-materials` e geração de URLs assinadas/públicas para download.

---

## 4. Perfis de Acesso e Fluxos Principais

### 4.1. Visitante (Público)
- Vitrine inicial (`/`) com indicadores reais do catálogo e categorias ativas.
- Catálogo completo (`/catalogo`) com busca textual, filtro por categoria, nível e ordenação.
- Páginas de categorias (`/categorias`, `/categorias/:slug`), detalhes do curso (`/cursos/:slug`) e perfil público do professor (`/professores/:id`).
- Páginas institucionais (`/sobre`, `/contato`, `/termos`, `/privacidade`).

### 4.2. Aluno (`/aluno`)
- **Dashboard:** Resumo de cursos ativos, aulas concluídas, horas estudadas, média de progresso e conquistas recentes.
- **Player de Aulas (`/aluno/cursos/:courseId/aulas/:lessonId`):** Reprodução de vídeos (YouTube, Vimeo e MP4/Storage), leitura em Markdown, download de materiais complementares e marcação de conclusão com desbloqueio automático de badges.
- **Gestão Pessoal:** Meus Cursos, Continuar Assistindo, Cursos Concluídos, Materiais, Meu Progresso, Badges, Perfil e Configurações.

### 4.3. Professor (`/professor`)
- **Estúdio Docente:** Criação e edição de cursos (`/professor/cursos/novo`, `/professor/cursos/:courseId/editar`).
- **Estrutura Curricular (`/professor/cursos/:courseId/estrutura`):** Criação, edição, reordenação e exclusão de módulos e aulas.
- **Editor de Aula & Materiais (`/professor/cursos/:courseId/aulas/:lessonId/editar`):** Configuração de vídeo, texto Markdown, amostra grátis, estado de manutenção e upload real de arquivos para o Supabase Storage.
- **Acompanhamento:** Preview do curso, lista de alunos matriculados e indicadores de conclusão.

### 4.4. Administrador (`/admin`)
- **Console Administrativo:** Métricas globais da plataforma e atividade recente.
- **Gestão de Pessoas:** Listagem, criação de contas, alteração de perfil (`student`, `teacher`, `admin`) e suspensão/reativação de usuários.
- **Governança de Catálogo:** Gestão global de cursos, fila de moderação editorial, categorias e regras de badges.
- **Matrículas, Auditoria e Configurações:** Gestão de matrículas, visualização de `audit_logs` e configurações globais (`platform_settings`, incluindo aviso global de manutenção).

---

## 5. Infraestrutura de Banco de Dados e Segurança (Supabase)

O schema PostgreSQL é gerenciado pelas migrações em `supabase/migrations/`, com destaque para a migração de endurecimento de produção `20261201000003_production_backend_hardening.sql`:

- **Tabelas Principais:** `profiles`, `categories`, `badges`, `courses`, `modules`, `lessons`, `course_materials`, `enrollments`, `lesson_progress`, `user_badges`, `audit_logs`, `platform_settings`.
- **Segurança RLS (Row Level Security):** Habilitada em todas as tabelas com políticas otimizadas utilizando `(select auth.uid())` e funções `SECURITY DEFINER` com `search_path = ''`.
- **Proteção contra Escalação de Privilégios:**
  - Trigger `handle_new_user()` impede auto-atribuição de `admin` no cadastro público.
  - Trigger `protect_profile_privileged_columns()` impede que usuários comuns alterem `role`, `status` ou `email` diretamente via API.
- **Funções RPC Públicas Seguras:** `get_course_enrollment_counts` e `get_course_instructors` expõem apenas contagens agregadas e dados públicos de docentes sem vazar dados privados de alunos.
- **Storage Buckets:** `course-materials` (25 MB), `course-thumbnails` (10 MB) e `avatars` (5 MB) com políticas `SELECT`, `INSERT`, `UPDATE` e `DELETE`.

---

## 6. Configuração de Variáveis de Ambiente na Vercel

Para operação em produção na Vercel (**Project Settings → Environment Variables**):

| Variável | Escopo | Finalidade |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Público (Build + Runtime) | URL do projeto Supabase (`https://oobzkgmgwmojpkdrhlwc.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Público (Build + Runtime) | Chave pública `publishable` ou `anon` do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Servidor (Apenas Vercel) | Chave secreta usada exclusivamente por `/api/admin/users` (nunca prefixar com `VITE_`) |

---

## 7. Checklist Operacional de Implantação e Manutenção

1. **Banco de Dados:** Executar `supabase/migrations/20261201000003_production_backend_hardening.sql` no **SQL Editor** do Supabase.
2. **Variáveis na Vercel:** Configurar as 3 variáveis acima e executar **Redeploy** do projeto.
3. **Validação de Saúde:** Acessar `https://cortex-eta-wine.vercel.app/api/health` e confirmar retorno `200 OK` com `"ok": true`, `"schemaReady": true` e `"adminApiConfigured": true`.
4. **Primeiro Administrador:** Realizar cadastro em `/cadastro` e promover o usuário no SQL Editor do Supabase:
   ```sql
   update public.profiles
   set role = 'admin', status = 'active'
   where email = 'seu-email@dominio.com';
   ```

---

## 8. Verificação Técnica Executada

Antes da publicação da versão `1.0.0`, os seguintes controles de qualidade foram executados com sucesso:
- `npm run typecheck` (`tsc --noEmit`) — **0 erros**
- `npm run lint` (`eslint src`) — **0 erros**
- `npm test` (`vitest run`) — **6/6 suítes de testes aprovadas**
- `npm run build` (`tsc -b && vite build`) — **Build de produção gerado com sucesso**
- `npx astryx doctor --built .` — **27 verificações aprovadas, 0 falhas**
