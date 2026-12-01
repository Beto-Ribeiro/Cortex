import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { services } from '@/services/service-registry';
import type { AuthSession, PlatformSettings, User } from '@/types/domain.types';
import type { RegisterUserInput, RegisterUserResult } from '@/types/dto.types';

interface AuthContextValue {
  session: AuthSession | null;
  currentUser: User | null;
  platformSettings: PlatformSettings | null;
  isLoading: boolean;
  loginWithCredentials: (email: string, password: string) => Promise<AuthSession>;
  registerUser: (input: RegisterUserInput) => Promise<RegisterUserResult>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => Promise<void>;
  refreshPlatformSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUserForSession = useCallback(async (nextSession: AuthSession | null) => {
    if (!nextSession) {
      setCurrentUser(null);
      return;
    }
    const user = await services.users.getUserById(nextSession.activeUserId);
    setCurrentUser(user);
  }, []);

  const refreshPlatformSettings = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const settings = await services.users.getPlatformSettings();
      setPlatformSettings(settings);
    } catch {
      // Ignora caso a tabela ainda nao esteja disponivel na inicializacao
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let active = true;

    async function hydrate() {
      try {
        const [existing] = await Promise.all([
          services.auth.getCurrentSession(),
          refreshPlatformSettings(),
        ]);
        if (!active) return;
        setSession(existing);
        await loadUserForSession(existing);
      } catch {
        if (active) {
          setSession(null);
          setCurrentUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void hydrate();

    const unsubscribe = services.auth.onSessionChange((next) => {
      if (!active) return;
      setSession(next);
      if (!next) {
        setCurrentUser(null);
      } else {
        void loadUserForSession(next);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadUserForSession, refreshPlatformSettings]);

  const loginWithCredentials = useCallback(async (email: string, password: string) => {
    const next = await services.auth.loginWithCredentials(email, password);
    const user = await services.users.getUserById(next.activeUserId);
    setSession(next);
    setCurrentUser(user);
    return next;
  }, []);

  const registerUser = useCallback(async (input: RegisterUserInput) => {
    const result = await services.auth.registerUser(input);
    if (result.session) {
      const user = await services.users.getUserById(result.session.activeUserId);
      setSession(result.session);
      setCurrentUser(user);
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    await services.auth.logout();
    setSession(null);
    setCurrentUser(null);
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    if (!session) return;
    const user = await services.users.getUserById(session.activeUserId);
    setCurrentUser(user);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      currentUser,
      platformSettings,
      isLoading,
      loginWithCredentials,
      registerUser,
      logout,
      refreshCurrentUser,
      refreshPlatformSettings,
    }),
    [
      session,
      currentUser,
      platformSettings,
      isLoading,
      loginWithCredentials,
      registerUser,
      logout,
      refreshCurrentUser,
      refreshPlatformSettings,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
