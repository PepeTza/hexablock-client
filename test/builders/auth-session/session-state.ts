import type { AuthSession } from '@application/ports/auth-service';

import { AuthSessionMother } from './auth-session-mother';

/** The session the phone keeps when a use case runs. */
export type SessionState = 'active' | 'none' | 'expired';

/** The stored session for `state`: the player's, an expired one, or none. */
export function storedSessionFor(state: SessionState): AuthSession | null {
  if (state === 'none') return null;
  return state === 'expired'
    ? AuthSessionMother.anExpiredPlayer()
    : AuthSessionMother.aPlayer();
}
