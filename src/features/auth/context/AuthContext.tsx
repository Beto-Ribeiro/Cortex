import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { demoSimulationControls, services } from '@/services/service-registry';
import type { SimulatedSession, User, UserRole } from '@/types/domain.types';
import type { RegisterUserInput } from '@/types/dto.types';

interface AuthContextValue {
  session: SimulatedSession | null;
  currentUser: User | null;
  isLoading: boolean;
  isForceError: boolean;
  demoVersion: number;
  loginWithCredentials: (email: string, password: string) => Promise<SimulatedSession>;
  loginAsRole: (role: UserRole, userId?: string) => Promise<SimulatedSession>;
  registerUser: (input: RegisterUserInput) => Promise<SimulatedSession>;
  logout: () => Promise<void>;
  simulateSessionExpiry: () => Promise<void>;
  clearSessionExpiry: () => Promise<void>;
  refreshCurrentUser: () => Promise<void>;
  setForceError: (enabled: boolean) => void;
  resetDemoData: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SimulatedSession | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isForceError, setIsForceErrorState] = useState(() =>
    demoSimulationControls.isForceErrorEnabled(),
  );
  const [demoVersion, setDemoVersion] = useState(0);

  const loadUserForSession = useCallback(async (nextSession: SimulatedSession | null) => {
    if (!nextSession) {
      setCurrentUser(null);
      return;
    }
    const user = await services.users.getUserById(nextSession.activeUserId);
    setCurrentUser(user);
  }, []);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const existing = await services.auth.getCurrentSession();
        if (!active) return;
        setSession(existing);
        await loadUserForSession(existing);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void hydrate();

    const unsubscribe = services.auth.onSessionChange((next) => {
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
  }, [loadUserForSession]);

  const loginWithCredentials = useCallback(async (email: string, password: string) => {
    const next = await services.auth.loginWithCredentials(email, password);
    const user = await services.users.getUserById(next.activeUserId);
    setSession(next);
    setCurrentUser(user);
    return next;
  }, []);

  const loginAsRole = useCallback(async (role: UserRole, userId?: string) => {
    const next = await services.auth.loginAsDemoRole(role, userId);
    const user = await services.users.getUserById(next.activeUserId);
    setSession(next);
    setCurrentUser(user);
    return next;
  }, []);

  const registerUser = useCallback(async (input: RegisterUserInput) => {
    const next = await services.auth.registerSimulatedUser(input);
    const user = await services.users.getUserById(next.activeUserId);
    setSession(next);
    setCurrentUser(user);
    return next;
  }, []);

  const logout = useCallback(async () => {
    await services.auth.logout();
    setSession(null);
    setCurrentUser(null);
  }, []);

  const simulateSessionExpiry = useCallback(async () => {
    await services.auth.simulateSessionExpiry();
  }, []);

  const clearSessionExpiry = useCallback(async () => {
    const restored = await services.auth.clearSimulatedExpiry();
    setSession(restored);
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    if (!session) return;
    const user = await services.users.getUserById(session.activeUserId);
    setCurrentUser(user);
  }, [session]);

  const setForceError = useCallback((enabled: boolean) => {
    demoSimulationControls.setForceError(enabled);
    setIsForceErrorState(enabled);
    setDemoVersion((v) => v + 1);
  }, []);

  const resetDemoData = useCallback(() => {
    demoSimulationControls.resetDemoDatabase();
    setIsForceErrorState(false);
    setSession(null);
    setCurrentUser(null);
    setDemoVersion((v) => v + 1);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      currentUser,
      isLoading,
      isForceError,
      demoVersion,
      loginWithCredentials,
      loginAsRole,
      registerUser,
      logout,
      simulateSessionExpiry,
      clearSessionExpiry,
      refreshCurrentUser,
      setForceError,
      resetDemoData,
    }),
    [
      session,
      currentUser,
      isLoading,
      isForceError,
      demoVersion,
      loginWithCredentials,
      loginAsRole,
      registerUser,
      logout,
      simulateSessionExpiry,
      clearSessionExpiry,
      refreshCurrentUser,
      setForceError,
      resetDemoData,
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
