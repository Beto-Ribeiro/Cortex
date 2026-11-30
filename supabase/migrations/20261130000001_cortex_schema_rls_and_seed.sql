-- ============================================================================
-- CORTEX LMS — ETAPA 2: SCHEMA POSTGRESQL, RLS, TRIGGERS, STORAGE E SEED
-- Projeto Supabase: oobzkgmgwmojpkdrhlwc
-- ============================================================================

-- 1. TABELAS PRINCIPAIS
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  title text,
  bio text,
  avatar_label text not null default 'CX',
  specialty text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text not null unique,
  description text not null default '',
  icon_name text not null default 'viewColumns',
  sort_order int not null default 1,
  is_active boolean not null default true
);

create table if not exists public.badges (
  id text primary key,
  title text not null,
  description text not null,
  icon_name text not null default 'success',
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  criteria_type text not null check (criteria_type in ('course_completion', 'courses_count', 'first_lesson', 'category_mastery', 'manual')),
  criteria_course_id text,
  criteria_category_id text,
  criteria_target_count int default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.courses (
  id text primary key,
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  category_id text not null references public.categories(id),
  teacher_id uuid not null references public.profiles(id),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  estimated_hours int not null default 1,
  thumbnail_accent text not null default 'purple',
  objectives text[] not null default '{}',
  requirements text[] not null default '{}',
  badge_id text references public.badges(id) on delete set null,
  moderation_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.modules (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  sort_order int not null default 1
);

create table if not exists public.lessons (
  id text primary key,
  module_id text not null references public.modules(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  title text not null,
  summary text not null default '',
  sort_order int not null default 1,
  content_type text not null default 'video' check (content_type in ('video', 'text', 'file', 'mixed')),
  duration_minutes int not null default 10,
  video_url text,
  text_content text,
  is_preview_free boolean not null default false,
  is_unavailable boolean not null default false,
  unavailable_reason text
);

create table if not exists public.course_materials (
  id text primary key,
  lesson_id text not null references public.lessons(id) on delete cascade,
  title text not null,
  filename text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  storage_path text,
  preview_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  id text primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  last_accessed_lesson_id text,
  last_accessed_at timestamptz,
  unique (student_id, course_id)
);

create table if not exists public.lesson_progress (
  id text primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  is_completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (student_id, lesson_id)
);

create table if not exists public.user_badges (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id text not null references public.badges(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  reason text not null default '',
  unique (user_id, badge_id)
);

create table if not exists public.audit_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  actor_id text not null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  target_type text not null,
  target_id text,
  details text not null
);

create table if not exists public.platform_settings (
  id text primary key default 'global',
  platform_name text not null default 'Cortex LMS',
  allow_self_registration boolean not null default true,
  require_moderation_before_publish boolean not null default false,
  open_demo_enrollments boolean not null default true,
  maintenance_banner_message text not null default '',
  is_maintenance_banner_enabled boolean not null default false
);

-- 2. FUNCOES AUXILIARES E TRIGGERS
-- ----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

create or replace function public.is_course_teacher(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.courses
    where id = p_course_id and teacher_id = auth.uid()
  );
$$;

create or replace function public.is_enrolled_in_course(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.enrollments
    where course_id = p_course_id
      and student_id = auth.uid()
      and status <> 'cancelled'
  );
$$;

create or replace function public.is_teacher_of_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.enrollments e
    join public.courses c on c.id = e.course_id
    where e.student_id = p_student_id
      and c.teacher_id = auth.uid()
      and e.status <> 'cancelled'
  );
$$;

create or replace function public.can_read_course(p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and (
        c.status = 'published'
        or c.teacher_id = auth.uid()
        or public.is_admin()
        or public.is_enrolled_in_course(c.id)
      )
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_role text;
  v_initials text;
begin
  v_name := coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));
  v_role := coalesce(new.raw_user_meta_data->>'role', 'student');
  if v_role not in ('student', 'teacher', 'admin') then
    v_role := 'student';
  end if;
  v_initials := upper(left(regexp_replace(v_name, '\s+', '', 'g'), 2));
  if v_initials = '' then
    v_initials := 'CX';
  end if;

  insert into public.profiles (id, name, email, role, status, title, bio, avatar_label, specialty)
  values (
    new.id,
    v_name,
    new.email,
    v_role,
    coalesce(new.raw_user_meta_data->>'status', 'active'),
    new.raw_user_meta_data->>'title',
    new.raw_user_meta_data->>'bio',
    coalesce(new.raw_user_meta_data->>'avatar_label', v_initials),
    new.raw_user_meta_data->>'specialty'
  )
  on conflict (id) do update set
    name = excluded.name,
    role = excluded.role,
    title = coalesce(excluded.title, public.profiles.title),
    bio = coalesce(excluded.bio, public.profiles.bio),
    specialty = coalesce(excluded.specialty, public.profiles.specialty),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.badges enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.course_materials enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.user_badges enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_settings enable row level security;

-- Profiles
drop policy if exists "profiles_read_public_teachers_and_self" on public.profiles;
create policy "profiles_read_public_teachers_and_self" on public.profiles
  for select using (
    role = 'teacher'
    or id = auth.uid()
    or public.is_admin()
    or public.is_teacher_of_student(profiles.id)
  );

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Categories
drop policy if exists "categories_read_all" on public.categories;
create policy "categories_read_all" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_write" on public.categories;
create policy "categories_admin_write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- Badges
drop policy if exists "badges_read_all" on public.badges;
create policy "badges_read_all" on public.badges
  for select using (true);

drop policy if exists "badges_admin_write" on public.badges;
create policy "badges_admin_write" on public.badges
  for all using (public.is_admin()) with check (public.is_admin());

-- Courses
drop policy if exists "courses_select_policy" on public.courses;
create policy "courses_select_policy" on public.courses
  for select using (
    status = 'published'
    or teacher_id = auth.uid()
    or public.is_admin()
    or public.is_enrolled_in_course(courses.id)
  );

drop policy if exists "courses_teacher_insert" on public.courses;
create policy "courses_teacher_insert" on public.courses
  for insert with check (
    teacher_id = auth.uid() or public.is_admin()
  );

drop policy if exists "courses_teacher_update_delete" on public.courses;
create policy "courses_teacher_update_delete" on public.courses
  for all using (teacher_id = auth.uid() or public.is_admin())
  with check (teacher_id = auth.uid() or public.is_admin());

-- Modules
drop policy if exists "modules_select_policy" on public.modules;
create policy "modules_select_policy" on public.modules
  for select using (public.can_read_course(modules.course_id));

drop policy if exists "modules_write_policy" on public.modules;
create policy "modules_write_policy" on public.modules
  for all using (public.is_course_teacher(modules.course_id) or public.is_admin())
  with check (public.is_course_teacher(modules.course_id) or public.is_admin());

-- Lessons
drop policy if exists "lessons_select_policy" on public.lessons;
create policy "lessons_select_policy" on public.lessons
  for select using (public.can_read_course(lessons.course_id));

drop policy if exists "lessons_write_policy" on public.lessons;
create policy "lessons_write_policy" on public.lessons
  for all using (public.is_course_teacher(lessons.course_id) or public.is_admin())
  with check (public.is_course_teacher(lessons.course_id) or public.is_admin());

-- Course Materials
drop policy if exists "materials_select_policy" on public.course_materials;
create policy "materials_select_policy" on public.course_materials
  for select using (true);

drop policy if exists "materials_write_policy" on public.course_materials;
create policy "materials_write_policy" on public.course_materials
  for all using (
    exists (
      select 1 from public.lessons l
      join public.courses c on c.id = l.course_id
      where l.id = course_materials.lesson_id
        and (c.teacher_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.lessons l
      join public.courses c on c.id = l.course_id
      where l.id = course_materials.lesson_id
        and (c.teacher_id = auth.uid() or public.is_admin())
    )
  );

-- Enrollments
drop policy if exists "enrollments_select_policy" on public.enrollments;
create policy "enrollments_select_policy" on public.enrollments
  for select using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(enrollments.course_id)
  );

drop policy if exists "enrollments_write_policy" on public.enrollments;
create policy "enrollments_write_policy" on public.enrollments
  for all using (student_id = auth.uid() or public.is_admin())
  with check (student_id = auth.uid() or public.is_admin());

-- Lesson Progress
drop policy if exists "lesson_progress_select_policy" on public.lesson_progress;
create policy "lesson_progress_select_policy" on public.lesson_progress
  for select using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(lesson_progress.course_id)
  );

drop policy if exists "lesson_progress_write_policy" on public.lesson_progress;
create policy "lesson_progress_write_policy" on public.lesson_progress
  for all using (student_id = auth.uid() or public.is_admin())
  with check (student_id = auth.uid() or public.is_admin());

-- User Badges
drop policy if exists "user_badges_select_policy" on public.user_badges;
create policy "user_badges_select_policy" on public.user_badges
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "user_badges_insert_policy" on public.user_badges;
create policy "user_badges_insert_policy" on public.user_badges
  for insert with check (user_id = auth.uid() or public.is_admin());

-- Audit Logs
drop policy if exists "audit_logs_admin_select" on public.audit_logs;
create policy "audit_logs_admin_select" on public.audit_logs
  for select using (public.is_admin());

drop policy if exists "audit_logs_authenticated_insert" on public.audit_logs;
create policy "audit_logs_authenticated_insert" on public.audit_logs
  for insert with check (auth.uid() is not null);

-- Platform Settings
drop policy if exists "platform_settings_read_all" on public.platform_settings;
create policy "platform_settings_read_all" on public.platform_settings
  for select using (true);

drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write" on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- 4. STORAGE POLICIES (Buckets: course-materials, course-thumbnails, avatars)
-- ----------------------------------------------------------------------------
drop policy if exists "storage_public_read_cortex" on storage.objects;
create policy "storage_public_read_cortex" on storage.objects
  for select using (bucket_id in ('course-materials', 'course-thumbnails', 'avatars'));

drop policy if exists "storage_auth_upload_cortex" on storage.objects;
create policy "storage_auth_upload_cortex" on storage.objects
  for insert with check (
    auth.uid() is not null
    and bucket_id in ('course-materials', 'course-thumbnails', 'avatars')
  );

drop policy if exists "storage_auth_delete_cortex" on storage.objects;
create policy "storage_auth_delete_cortex" on storage.objects
  for delete using (
    auth.uid() is not null
    and bucket_id in ('course-materials', 'course-thumbnails', 'avatars')
  );

-- 5. SEED INICIAL IDEMPOTENTE (CATEGORIAS, BADGES E CONFIGURACOES)
-- ----------------------------------------------------------------------------

insert into public.platform_settings (
  id, platform_name, allow_self_registration, require_moderation_before_publish,
  open_demo_enrollments, maintenance_banner_message, is_maintenance_banner_enabled
) values (
  'global', 'Cortex LMS', true, false, true, '', false
) on conflict (id) do nothing;

insert into public.categories (id, name, slug, description, icon_name, sort_order, is_active) values
  ('cat-arch', 'Arquitetura de Software', 'arquitetura-de-software', 'Padrões estruturais, escalabilidade, modularidade e engenharia de aplicações modernas.', 'wrench', 1, true),
  ('cat-design', 'Design Systems & UI', 'design-systems-ui', 'Tokens semânticos, acessibilidade WCAG, tipografia e bibliotecas de componentes.', 'viewColumns', 2, true),
  ('cat-ai', 'Inteligência Artificial', 'inteligencia-artificial', 'Engenharia de prompt, sistemas agênticos, avaliação de modelos e IA aplicada.', 'info', 3, true),
  ('cat-qa', 'Qualidade & Testes', 'qualidade-e-testes', 'Estratégias de testes automatizados, contratos e confiabilidade em produção.', 'checkDouble', 4, true),
  ('cat-cs', 'Ciência da Computação', 'ciencia-da-computacao', 'Algoritmos, estruturas de dados, complexidade e fundamentos matemáticos.', 'search', 5, true),
  ('cat-logic', 'Sabedoria & Lógica', 'sabedoria-e-logica', 'Pensamento crítico, epistemologia tecnológica e arquitetura do conhecimento.', 'clock', 6, true)
on conflict (id) do nothing;

insert into public.badges (id, title, description, icon_name, rarity, criteria_type, criteria_course_id, criteria_target_count) values
  ('badge-first-step', 'Primeiro Sinapse', 'Concluiu sua primeira aula na plataforma Cortex.', 'check', 'common', 'first_lesson', null, 1),
  ('badge-design-master', 'Guardião dos Tokens', 'Concluiu 100% do curso Design Systems na Prática com Tokens e Acessibilidade.', 'viewColumns', 'rare', 'course_completion', 'course-design-systems', 1),
  ('badge-frontend-architect', 'Arquiteto do Córtex', 'Concluiu 100% do curso Arquitetura Frontend Escalável com React 19 e TypeScript.', 'wrench', 'epic', 'course_completion', 'course-react-arch', 1),
  ('badge-scholar-3', 'Erudito em Ascensão', 'Concluiu pelo menos 3 cursos completos no Cortex.', 'checkDouble', 'epic', 'courses_count', null, 3),
  ('badge-ai-pioneer', 'Navegador Cognitivo', 'Concluiu 100% do curso Engenharia de Prompt e Sistemas Cognitivos.', 'info', 'rare', 'course_completion', 'course-ai-prompts', 1),
  ('badge-luminary-5', 'Lumina da Sabedoria', 'Marco lendário: concluiu 5 cursos completos na plataforma.', 'success', 'legendary', 'courses_count', null, 5)
on conflict (id) do nothing;
