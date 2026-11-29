import type { DomainEvent } from '../engine/events/domain-event';

/**
 * An account session started after logging in or registering (CU-10 step 8,
 * CU-11). Whoever must act on it subscribes (Observer): today, sending the
 * scores queued for that account (CU-13). Carries only the `userId`, never
 * the username or the token, so it can be logged safely (decision 22).
 */
export interface SessionStarted extends DomainEvent {
  readonly type: 'SessionStarted';
  readonly userId: string;
}
