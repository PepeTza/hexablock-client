import type { AuthSession } from './auth-service';

/**
 * Port (DIP): keeps the account session between app launches (CU-10 step 6,
 * CU-11). Only the account session: progress and saved games have their own
 * ports. The mobile app stores it in the phone's secure storage; the admin
 * panel keeps it in memory.
 */
export interface IAuthSessionStore {
  /** The stored session, or `null` when there is none or it is unreadable. */
  load(): Promise<AuthSession | null>;
  save(session: AuthSession): Promise<void>;
  clear(): Promise<void>;
}

/**
 * A stored session whose token has expired is not an active session: the
 * player must log in again (CU-11 A5). There is no automatic refresh yet.
 */
export function isSessionExpired(session: AuthSession, now: number): boolean {
  return session.expiresAt <= now;
}
