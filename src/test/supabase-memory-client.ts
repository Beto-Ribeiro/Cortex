import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, unknown>;

interface AuthAccount {
  id: string;
  email: string;
  password: string;
  user_metadata: Record<string, unknown>;
}

const UNIQUE_KEYS: Record<string, string[]> = {
  profiles: ['id'],
  categories: ['id'],
  badges: ['id'],
  courses: ['id'],
  modules: ['id'],
  lessons: ['id'],
  course_materials: ['id'],
  enrollments: ['student_id', 'course_id'],
  lesson_progress: ['student_id', 'lesson_id'],
  user_badges: ['user_id', 'badge_id'],
  audit_logs: ['id'],
  platform_settings: ['id'],
};

export function createInMemorySupabaseTestHarness() {
  const tables: Record<string, Row[]> = {
    profiles: [],
    categories: [],
    badges: [],
    courses: [],
    modules: [],
    lessons: [],
    course_materials: [],
    enrollments: [],
    lesson_progress: [],
    user_badges: [],
    audit_logs: [],
    platform_settings: [],
  };

  const accounts = new Map<string, AuthAccount>();
  let activeSessionUser: AuthAccount | null = null;
  const authListeners = new Set<(event: string, session: { user: AuthAccount } | null) => void>();
  const storageObjects = new Set<string>();

  function reset() {
    for (const key of Object.keys(tables)) {
      tables[key] = [];
    }
    accounts.clear();
    activeSessionUser = null;
    storageObjects.clear();

    tables.platform_settings.push({
      id: 'global',
      platform_name: 'Cortex LMS',
      allow_self_registration: true,
      require_moderation_before_publish: false,
      open_demo_enrollments: true,
      open_enrollments: true,
      maintenance_banner_message: '',
      is_maintenance_banner_enabled: false,
    });

    tables.categories.push(
      {
        id: 'cat-arch',
        name: 'Arquitetura de Software',
        slug: 'arquitetura-de-software',
        description: 'Padrões estruturais e escalabilidade.',
        icon_name: 'wrench',
        sort_order: 1,
        is_active: true,
      },
      {
        id: 'cat-design',
        name: 'Design Systems & UI',
        slug: 'design-systems-ui',
        description: 'Tokens semânticos e acessibilidade.',
        icon_name: 'viewColumns',
        sort_order: 2,
        is_active: true,
      },
    );

    tables.badges.push(
      {
        id: 'badge-first-step',
        title: 'Primeira Sinapse',
        description: 'Concluiu sua primeira aula na plataforma Cortex.',
        icon_name: 'check',
        rarity: 'common',
        criteria_type: 'first_lesson',
        criteria_course_id: null,
        criteria_category_id: null,
        criteria_target_count: 1,
        created_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'badge-first-course',
        title: 'Trilha Concluída',
        description: 'Concluiu 100% do seu primeiro curso na plataforma Cortex.',
        icon_name: 'viewColumns',
        rarity: 'rare',
        criteria_type: 'courses_count',
        criteria_course_id: null,
        criteria_category_id: null,
        criteria_target_count: 1,
        created_at: '2026-12-01T00:00:00Z',
      },
    );
  }

  function seedAccount(input: {
    id: string;
    name: string;
    email: string;
    password: string;
    role: 'student' | 'teacher' | 'admin';
    status?: 'active' | 'suspended';
    title?: string;
  }) {
    const email = input.email.toLowerCase();
    const account: AuthAccount = {
      id: input.id,
      email,
      password: input.password,
      user_metadata: { name: input.name, role: input.role },
    };
    accounts.set(email, account);
    const now = new Date().toISOString();
    tables.profiles.push({
      id: input.id,
      name: input.name,
      email,
      role: input.role,
      status: input.status ?? 'active',
      title: input.title ?? null,
      bio: null,
      avatar_label: input.name.slice(0, 2).toUpperCase(),
      specialty: null,
      created_at: now,
      updated_at: now,
    });
  }

  function createQueryBuilder(tableName: string) {
    const predicates: Array<(row: Row) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitCount: number | null = null;
    let isHeadCount = false;
    let pendingAction:
      | { type: 'select' }
      | { type: 'insert'; rows: Row[] }
      | { type: 'upsert'; rows: Row[]; onConflict?: string; ignoreDuplicates?: boolean }
      | { type: 'update'; patch: Row }
      | { type: 'delete' } = { type: 'select' };
    let mode: 'many' | 'single' | 'maybeSingle' = 'many';

    function execute() {
      const store = tables[tableName] ?? (tables[tableName] = []);

      if (pendingAction.type === 'insert') {
        const now = new Date().toISOString();
        const inserted = pendingAction.rows.map((r) => ({
          created_at: r.created_at ?? now,
          updated_at: r.updated_at ?? now,
          timestamp: r.timestamp ?? now,
          ...r,
        }));
        store.push(...inserted);
        const out =
          mode === 'single' || mode === 'maybeSingle' ? inserted[0] ?? null : inserted;
        return { data: out, error: null, count: inserted.length };
      }

      if (pendingAction.type === 'upsert') {
        const now = new Date().toISOString();
        const conflictCols = pendingAction.onConflict
          ? pendingAction.onConflict.split(',').map((s) => s.trim())
          : (UNIQUE_KEYS[tableName] ?? ['id']);

        const results: Row[] = [];
        for (const incoming of pendingAction.rows) {
          const existingIdx = store.findIndex((existing) =>
            conflictCols.every((col) => existing[col] === incoming[col]),
          );
          if (existingIdx >= 0) {
            if (!pendingAction.ignoreDuplicates) {
              store[existingIdx] = { ...store[existingIdx], ...incoming };
            }
            results.push(store[existingIdx]);
          } else {
            const created = {
              created_at: incoming.created_at ?? now,
              updated_at: incoming.updated_at ?? now,
              ...incoming,
            };
            store.push(created);
            results.push(created);
          }
        }
        const out = mode === 'single' || mode === 'maybeSingle' ? results[0] ?? null : results;
        return { data: out, error: null, count: results.length };
      }

      if (pendingAction.type === 'update') {
        const matched: Row[] = [];
        for (let i = 0; i < store.length; i += 1) {
          if (predicates.every((fn) => fn(store[i]))) {
            store[i] = { ...store[i], ...pendingAction.patch };
            matched.push(store[i]);
          }
        }
        const out = mode === 'single' || mode === 'maybeSingle' ? matched[0] ?? null : matched;
        return { data: out, error: null, count: matched.length };
      }

      if (pendingAction.type === 'delete') {
        const remaining = store.filter((row) => !predicates.every((fn) => fn(row)));
        if (tableName === 'courses') {
          const deletedIds = new Set(
            store
              .filter((row) => predicates.every((fn) => fn(row)))
              .map((r) => String(r.id)),
          );
          tables.modules = tables.modules.filter((m) => !deletedIds.has(String(m.course_id)));
          tables.lessons = tables.lessons.filter((l) => !deletedIds.has(String(l.course_id)));
          tables.enrollments = tables.enrollments.filter(
            (e) => !deletedIds.has(String(e.course_id)),
          );
        }
        tables[tableName] = remaining;
        return { data: null, error: null, count: 0 };
      }

      let rows = store.filter((row) => predicates.every((fn) => fn(row)));
      const totalMatched = rows.length;

      if (orderCol) {
        const col = orderCol;
        rows = [...rows].sort((a, b) => {
          const va = a[col];
          const vb = b[col];
          if (va === vb) return 0;
          if (va === undefined || va === null) return 1;
          if (vb === undefined || vb === null) return -1;
          return (va < vb ? -1 : 1) * (orderAsc ? 1 : -1);
        });
      }

      if (limitCount !== null) {
        rows = rows.slice(0, limitCount);
      }

      if (isHeadCount) {
        return { data: null, error: null, count: totalMatched };
      }

      if (mode === 'single') {
        if (rows.length === 0) {
          return { data: null, error: { message: 'Row not found' }, count: 0 };
        }
        return { data: rows[0], error: null, count: 1 };
      }

      if (mode === 'maybeSingle') {
        return { data: rows[0] ?? null, error: null, count: rows.length };
      }

      return { data: rows, error: null, count: totalMatched };
    }

    const builder = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.head) {
          isHeadCount = true;
        }
        return builder;
      },
      insert(payload: Row | Row[]) {
        pendingAction = { type: 'insert', rows: Array.isArray(payload) ? payload : [payload] };
        return builder;
      },
      upsert(
        payload: Row | Row[],
        opts?: { onConflict?: string; ignoreDuplicates?: boolean },
      ) {
        pendingAction = {
          type: 'upsert',
          rows: Array.isArray(payload) ? payload : [payload],
          onConflict: opts?.onConflict,
          ignoreDuplicates: opts?.ignoreDuplicates,
        };
        return builder;
      },
      update(patch: Row) {
        pendingAction = { type: 'update', patch };
        return builder;
      },
      delete() {
        pendingAction = { type: 'delete' };
        return builder;
      },
      eq(col: string, val: unknown) {
        predicates.push((r) => r[col] === val);
        return builder;
      },
      neq(col: string, val: unknown) {
        predicates.push((r) => r[col] !== val);
        return builder;
      },
      in(col: string, vals: unknown[]) {
        const set = new Set(vals);
        predicates.push((r) => set.has(r[col]));
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return builder;
      },
      limit(n: number) {
        limitCount = n;
        return builder;
      },
      single() {
        mode = 'single';
        return Promise.resolve(execute());
      },
      maybeSingle() {
        mode = 'maybeSingle';
        return Promise.resolve(execute());
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?:
          | ((value: { data: unknown; error: { message: string } | null; count: number }) => TResult1 | PromiseLike<TResult1>)
          | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) {
        return Promise.resolve(execute()).then(onfulfilled, onrejected);
      },
    };

    return builder;
  }

  function buildClient(ephemeral = false): SupabaseClient {
    const fakeClient = {
      from(tableName: string) {
        return createQueryBuilder(tableName);
      },
      rpc(fnName: string, params: Record<string, unknown>) {
        if (fnName === 'get_course_enrollment_counts') {
          const ids = new Set((params.p_course_ids as string[]) ?? []);
          const counts = new Map<string, number>();
          for (const e of tables.enrollments) {
            const cid = String(e.course_id);
            if (ids.has(cid) && e.status !== 'cancelled') {
              counts.set(cid, (counts.get(cid) ?? 0) + 1);
            }
          }
          const data = Array.from(counts.entries()).map(([course_id, active_count]) => ({
            course_id,
            active_count,
          }));
          return Promise.resolve({ data, error: null });
        }

        if (fnName === 'get_course_instructors') {
          const ids = new Set((params.p_user_ids as string[]) ?? []);
          const data = tables.profiles.filter((p) => ids.has(String(p.id)));
          return Promise.resolve({ data, error: null });
        }

        return Promise.resolve({ data: null, error: { message: `Unknown RPC ${fnName}` } });
      },
      auth: {
        async getSession() {
          if (ephemeral || !activeSessionUser) {
            return { data: { session: null }, error: null };
          }
          return {
            data: {
              session: {
                access_token: `token-${activeSessionUser.id}`,
                user: activeSessionUser,
              },
            },
            error: null,
          };
        },
        async signInWithPassword({ email, password }: { email: string; password: string }) {
          const normalized = email.trim().toLowerCase();
          const account = accounts.get(normalized);
          if (!account || account.password !== password) {
            return {
              data: { user: null, session: null },
              error: { message: 'Invalid login credentials' },
            };
          }
          if (!ephemeral) {
            activeSessionUser = account;
            for (const listener of authListeners) {
              listener('SIGNED_IN', { user: account });
            }
          }
          return {
            data: {
              user: account,
              session: { access_token: `token-${account.id}`, user: account },
            },
            error: null,
          };
        },
        async signUp({
          email,
          password,
          options,
        }: {
          email: string;
          password: string;
          options?: { data?: Record<string, unknown> };
        }) {
          const normalized = email.trim().toLowerCase();
          if (accounts.has(normalized)) {
            return {
              data: { user: null, session: null },
              error: { message: 'User already registered' },
            };
          }
          const id = `user-${crypto.randomUUID().slice(0, 8)}`;
          const meta = options?.data ?? {};
          const role = meta.role === 'teacher' ? 'teacher' : 'student';
          const name = String(meta.name ?? normalized.split('@')[0]);
          const now = new Date().toISOString();

          const account: AuthAccount = {
            id,
            email: normalized,
            password,
            user_metadata: meta,
          };
          accounts.set(normalized, account);

          tables.profiles.push({
            id,
            name,
            email: normalized,
            role,
            status: 'active',
            title: (meta.title as string | null) ?? null,
            bio: (meta.bio as string | null) ?? null,
            avatar_label: name.slice(0, 2).toUpperCase() || 'CX',
            specialty: (meta.specialty as string | null) ?? null,
            created_at: now,
            updated_at: now,
          });

          if (!ephemeral) {
            activeSessionUser = account;
            for (const listener of authListeners) {
              listener('SIGNED_IN', { user: account });
            }
          }

          return {
            data: {
              user: account,
              session: { access_token: `token-${id}`, user: account },
            },
            error: null,
          };
        },
        async signOut() {
          if (!ephemeral) {
            activeSessionUser = null;
            for (const listener of authListeners) {
              listener('SIGNED_OUT', null);
            }
          }
          return { error: null };
        },
        async resetPasswordForEmail() {
          return { data: {}, error: null };
        },
        async updateUser({ password }: { password?: string }) {
          if (!activeSessionUser) {
            return { data: { user: null }, error: { message: 'Auth session missing' } };
          }
          if (password) {
            activeSessionUser.password = password;
          }
          return { data: { user: activeSessionUser }, error: null };
        },
        onAuthStateChange(cb: (event: string, session: { user: AuthAccount } | null) => void) {
          authListeners.add(cb);
          return {
            data: {
              subscription: {
                unsubscribe: () => {
                  authListeners.delete(cb);
                },
              },
            },
          };
        },
      },
      storage: {
        from(_bucket: string) {
          return {
            async upload(path: string) {
              storageObjects.add(path);
              return { data: { path }, error: null };
            },
            async remove(paths: string[]) {
              for (const p of paths) storageObjects.delete(p);
              return { data: paths, error: null };
            },
            getPublicUrl(path: string) {
              return {
                data: { publicUrl: `https://test-project.supabase.co/storage/v1/object/public/course-materials/${path}` },
              };
            },
            async createSignedUrl(path: string) {
              return {
                data: { signedUrl: `https://test-project.supabase.co/storage/v1/object/sign/course-materials/${path}?token=1` },
                error: null,
              };
            },
          };
        },
      },
    };

    return fakeClient as unknown as SupabaseClient;
  }

  reset();

  return {
    client: buildClient(false),
    createEphemeral: () => buildClient(true),
    reset,
    seedAccount,
    tables,
  };
}
