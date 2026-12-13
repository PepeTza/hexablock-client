import type { SessionStarted } from '@domain/account/account-events';

import type { AuthSession } from '../ports/auth-service';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { IEventBus } from '../ports/event-bus';

/**
 * Shared step for CU-10 and CU-11: persists the new session and announces
 * `SessionStarted` (Observer) so subscribers can sync progress and scores.
 */
export async function startSession(
  session: AuthSession,
  sessions: Pick<IAuthSessionStore, 'save'>,
  events: IEventBus,
): Promise<void> {
  await sessions.save(session);
  const started: SessionStarted = {
    type: 'SessionStarted',
    userId: session.userId,
  };
  events.publish(started);
}
