import type { SimulatedSession, UserRole } from '@/types/domain.types';
import type { RegisterUserInput } from '@/types/dto.types';

/**
 * Contrato de autenticacao da plataforma.
 * Etapa 1: implementado por MockAuthService (somente demonstracao).
 * PLANEJADO PARA A ETAPA 2: sera implementado por SupabaseAuthService usando Supabase Auth.
 */
export interface AuthService {
  getCurrentSession(): Promise<SimulatedSession | null>;
  loginWithCredentials(email: string, passwordIgnoredInDemo: string): Promise<SimulatedSession>;
  loginAsDemoRole(role: UserRole, userId?: string): Promise<SimulatedSession>;
  registerSimulatedUser(input: RegisterUserInput): Promise<SimulatedSession>;
  requestPasswordRecovery(email: string): Promise<{ message: string }>;
  resetPasswordSimulated(token: string, newPassword: string): Promise<{ message: string }>;
  simulateSessionExpiry(): Promise<void>;
  clearSimulatedExpiry(): Promise<SimulatedSession | null>;
  logout(): Promise<void>;
  onSessionChange(listener: (session: SimulatedSession | null) => void): () => void;
}
