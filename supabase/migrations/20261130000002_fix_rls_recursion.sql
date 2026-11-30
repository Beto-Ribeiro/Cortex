-- ============================================================================
-- CORTEX LMS — CORRECAO DE RECURSAO MUTUA DE RLS (courses <-> enrollments <-> profiles)
-- ============================================================================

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

-- Profiles
drop policy if exists "profiles_read_public_teachers_and_self" on public.profiles;
create policy "profiles_read_public_teachers_and_self" on public.profiles
  for select using (
    role = 'teacher'
    or id = auth.uid()
    or public.is_admin()
    or public.is_teacher_of_student(profiles.id)
  );

-- Courses
drop policy if exists "courses_select_policy" on public.courses;
create policy "courses_select_policy" on public.courses
  for select using (
    status = 'published'
    or teacher_id = auth.uid()
    or public.is_admin()
    or public.is_enrolled_in_course(courses.id)
  );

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

-- Enrollments
drop policy if exists "enrollments_select_policy" on public.enrollments;
create policy "enrollments_select_policy" on public.enrollments
  for select using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(enrollments.course_id)
  );

-- Lesson Progress
drop policy if exists "lesson_progress_select_policy" on public.lesson_progress;
create policy "lesson_progress_select_policy" on public.lesson_progress
  for select using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_course_teacher(lesson_progress.course_id)
  );
