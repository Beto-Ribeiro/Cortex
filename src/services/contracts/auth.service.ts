import type { AuthSession } from '@/types/domain.types';
import type { RegisterUserInput, RegisterUserResult } from '@/types/dto.types';

export interface AuthService {
  getCurrentSession(): Promise<AuthSession | null>;
  loginWithCredentials(email: string, password: string): Promise<AuthSession>;
  registerUser(input: RegisterUserInput): Promise<RegisterUserResult>;
  requestPasswordRecovery(email: string): Promise<{ message: string }>;
  resetPassword(newPassword: string): Promise<{ message: string }>;
  logout(): Promise<void>;
  onSessionChange(listener: (session: AuthSession | null) => void): () => void;
}
