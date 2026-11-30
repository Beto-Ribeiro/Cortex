# PLANEJAMENTO PARA A ETAPA 2: BACKEND E INTEGRAÇÕES (SUPABASE)

> **AVISO OBRIGATÓRIO:**  
> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO**  
> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTAR AGORA**  
> Este documento descreve exclusivamente o planejamento arquitetural futuro para quando o proprietário do projeto aprovar formalmente o início da Etapa 2. Na Etapa 1 (atual), nenhum recurso do Supabase foi criado, instalado ou conectado.

---

## 1. INVENTÁRIO DE ENTIDADES (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

| Entidade | Descrição | Origem na Etapa 1 (`src/types/domain.types.ts`) |
| :--- | :--- | :--- |
| `profiles` | Perfis de usuários (`student`, `teacher`, `admin`), nome, título, bio, status | `User` |
| `categories` | Categorias do catálogo de cursos | `Category` |
| `courses` | Cursos com slug, status (`draft`, `published`, `archived`), nível e instrutor | `Course` |
| `modules` | Módulos ordenados pertencentes a um curso | `CourseModule` |
| `lessons` | Aulas ordenadas (`video`, `text`, `file`, `mixed`), duração e amostra grátis | `Lesson` |
| `course_materials` | Anexos complementares vinculados às aulas | `CourseMaterial` |
| `enrollments` | Matrículas entre alunos e cursos (`active`, `completed`, `cancelled`) | `Enrollment` |
| `lesson_progress` | Registro de conclusão por aluno e aula | `LessonProgress` |
| `badges` | Definição das conquistas e critérios | `Badge` |
| `user_badges` | Conquistas efetivamente desbloqueadas por aluno | `UserBadge` |
| `audit_logs` | Trilha de auditoria de ações críticas na plataforma | `AuditLogEntry` |
| `platform_settings` | Configurações globais da plataforma | `PlatformSettings` |

---

## 2. CONTRATOS USADOS PELO FRONTEND (ETAPA 1 -> ETAPA 2)

> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO**

O frontend já está desacoplado atrás de 7 contratos em `src/services/contracts/`:
1. `AuthService` -> atualmente `MockAuthService` -> futuro `SupabaseAuthService`
2. `UserService` -> atualmente `MockUserService` -> futuro `SupabaseUserService`
3. `CourseService` -> atualmente `MockCourseService` -> futuro `SupabaseCourseService`
4. `EnrollmentService` -> atualmente `MockEnrollmentService` -> futuro `SupabaseEnrollmentService`
5. `ProgressService` -> atualmente `MockProgressService` -> futuro `SupabaseProgressService`
6. `BadgeService` -> atualmente `MockBadgeService` -> futuro `SupabaseBadgeService`
7. `FileService` -> atualmente `MockFileService` -> futuro `SupabaseFileService`

---

## 3. OPERAÇÕES E EVENTOS IMPORTANTES (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

### Operações Necessárias no Backend
- Autenticação via JWT (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`, `signOut`).
- Consulta pública de catálogo filtrada por `status = 'published'`.
- Gestão editorial de cursos, módulos, aulas e reordenação transacional.
- Matrícula idempotente de alunos em cursos publicados.
- Marcação de aula concluída com recálculo seguro de percentual no servidor.
- Concessão **server-side** de badges (via Database Trigger ou Edge Function) ao atingir critérios.
- Upload autenticado de materiais e geração de URLs assinadas (*signed URLs*).

### Eventos Importantes (Auditoria e Triggers Futuros)
- `USER_REGISTERED` -> criação automática de linha em `profiles` via trigger em `auth.users`.
- `COURSE_PUBLISHED` -> validação de pelo menos 1 módulo e 1 aula + registro em `audit_logs`.
- `ENROLLMENT_CREATED` -> criação de matrícula + log.
- `LESSON_COMPLETED` -> recálculo de progresso + verificação automática de conclusão de curso e concessão de badge.
- `BADGE_AWARDED` -> registro imutável em `user_badges`.

---

## 4. PROPOSTA INICIAL DE TABELAS POSTGRESQL (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTAR AGORA**  
> Nenhuma migração SQL deve ser executada na Etapa 1.

Esboço conceitual de tabelas para a Etapa 2:
- `public.profiles (id uuid PK references auth.users, name text, email text unique, role text, status text, title text, bio text, specialty text, avatar_url text, created_at timestamptz, updated_at timestamptz)`
- `public.categories (id uuid PK, name text, slug text unique, description text, icon_name text, sort_order int, is_active boolean)`
- `public.courses (id uuid PK, slug text unique, title text, subtitle text, description text, category_id uuid FK, teacher_id uuid FK, level text, status text, estimated_hours int, thumbnail_accent text, badge_id uuid FK, moderation_note text, created_at timestamptz, updated_at timestamptz)`
- `public.modules (id uuid PK, course_id uuid FK on delete cascade, title text, description text, sort_order int)`
- `public.lessons (id uuid PK, module_id uuid FK on delete cascade, course_id uuid FK on delete cascade, title text, summary text, sort_order int, content_type text, duration_minutes int, video_path text, text_content text, is_preview_free boolean, is_unavailable boolean)`
- `public.course_materials (id uuid PK, lesson_id uuid FK on delete cascade, title text, filename text, mime_type text, size_bytes bigint, storage_path text, created_at timestamptz)`
- `public.enrollments (id uuid PK, student_id uuid FK, course_id uuid FK, status text, enrolled_at timestamptz, completed_at timestamptz, last_accessed_lesson_id uuid, last_accessed_at timestamptz, unique(student_id, course_id))`
- `public.lesson_progress (id uuid PK, student_id uuid FK, course_id uuid FK, lesson_id uuid FK, is_completed boolean, completed_at timestamptz, updated_at timestamptz, unique(student_id, lesson_id))`
- `public.badges (id uuid PK, title text, description text, icon_name text, rarity text, criteria_type text, criteria_course_id uuid, criteria_category_id uuid, criteria_target_count int, created_at timestamptz)`
- `public.user_badges (id uuid PK, user_id uuid FK, badge_id uuid FK, awarded_at timestamptz, reason text, unique(user_id, badge_id))`
- `public.audit_logs (id uuid PK, timestamp timestamptz, actor_id uuid, actor_name text, actor_role text, action text, target_type text, target_id text, details text)`

---

## 5. PROPOSTA DE POLÍTICAS RLS E PERMISSÕES (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTAR AGORA**

- **`profiles`**: leitura própria pelo usuário autenticado; leitura pública restrita para perfis com `role = 'teacher'`; escrita completa apenas pelo `admin` ou atualização de campos não privilegiados pelo próprio dono (nunca permitir que o usuário altere seu próprio `role` pelo cliente).
- **`courses`, `modules`, `lessons`**: leitura pública apenas quando `courses.status = 'published'` (e para `lessons`, conteúdo completo apenas para matriculados ou `is_preview_free = true`); escrita permitida ao `teacher_id = auth.uid()` ou `admin`.
- **`enrollments` e `lesson_progress`**: leitura e escrita restritas ao `student_id = auth.uid()`, mais leitura pelo professor dono do curso e gestão pelo `admin`.
- **`user_badges`**: leitura pelo próprio aluno; inserção bloqueada no cliente — feita exclusivamente via trigger/RPC/Edge Function `SECURITY DEFINER` para impedir fraude.
- **`audit_logs` e `platform_settings`**: leitura e administração restritas ao perfil `admin`.

---

## 6. NECESSIDADES DE STORAGE E AUTENTICAÇÃO (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

### Supabase Storage
- Bucket público controlado: `course-thumbnails` (capas e avatares).
- Buckets privados com *Signed URLs*: `course-materials` (PDFs, slides, arquivos anexados por professores) e `lesson-videos` (mídias privadas acessíveis apenas a alunos matriculados).

### Supabase Auth
- E-mail/Senha com confirmação e recuperação de senha real.
- Custom Claims ou lookup seguro de `role` em `profiles` (nunca confiar em `localStorage` ou metadados editáveis pelo cliente).

---

## 7. VARIÁVEIS DE AMBIENTE FUTURAS (PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO)

> **NÃO CRIAR `.env` COM CREDENCIAIS NA ETAPA 1.**  
> Somente após aprovação da Etapa 2 serão configuradas na Vercel e localmente:
- `VITE_SUPABASE_URL` — URL do projeto Supabase (pública no cliente)
- `VITE_SUPABASE_ANON_KEY` — Chave anônima pública do projeto Supabase
- `SUPABASE_SERVICE_ROLE_KEY` — Uso exclusivo server-side (Edge Functions/Admin scripts, **nunca** expor no frontend)

---

## 8. PLANO DE SUBSTITUIÇÃO DOS MOCKS PELO SUPABASE (ETAPA 2)

> **PLANEJADO PARA A ETAPA 2 - NÃO IMPLEMENTADO**

1. Instalar `@supabase/supabase-js` somente após autorização explícita da Etapa 2.
2. Criar `src/lib/supabase-client.ts` lendo `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Implementar os 7 adaptadores em `src/services/supabase/`:
   - `SupabaseAuthService`
   - `SupabaseUserService`
   - `SupabaseCourseService`
   - `SupabaseEnrollmentService`
   - `SupabaseProgressService`
   - `SupabaseBadgeService`
   - `SupabaseFileService`
4. Atualizar `src/services/service-registry.ts` para alternar via flag de ambiente ou substituir as instâncias `Mock*Service` pelas `Supabase*Service`.
5. Remover `DemoEnvironmentBanner`, `mock-storage.adapter.ts` e `src/mocks/seed/*` (ou restringir apenas a testes unitários).
6. Validar todos os fluxos ponta a ponta com RLS habilitado antes de promover o deploy na Vercel.
