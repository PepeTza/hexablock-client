import { Either } from '../common/either';
import type { ISessionRenewal } from '../ports/auth-service';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { AsyncCommandService } from './use-case';

/**
 * Outcome of renewing the stored session when the app opens (CU-11, RNF-10):
 * - `renewed`: a fresh 90-day session was stored silently.
 * - `guest`: no active session exists, so nothing was sent.
 * - `unauthorized`: the server rejected the token (`401`); the session was cleared
 *   while keeping local progress and queued items intact (CU-11 A5).
 * - `unavailable`: offline or server error; the current session stays valid
 *   until its own expiry.
 */
export type RenewSessionOutcome =
  | { readonly status: 'renewed' }
  | { readonly status: 'guest' }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'unavailable' };

/** Ports injected into `RenewSessionUseCase` (DIP). */
export interface RenewSessionDeps {
  readonly auth: ISessionRenewal;
  readonly sessions: Pick<IAuthSessionStore, 'loadActive' | 'save' | 'clear'>;
}

/**
 * CU-11 automatic renewal (RNF-10): when the app opens with an active session,
 * asks the server for a fresh 90-day token so regular players never log in
 * again. Saves the renewed session silently without re-emitting `SessionStarted`;
 * a network or server error keeps the current session, and a `401` ends it.
 */
export class RenewSessionUseCase implements AsyncCommandService<
  void,
  RenewSessionOutcome
> {
  constructor(private readonly deps: RenewSessionDeps) {}

  async execute(): Promise<Either<Error, RenewSessionOutcome>> {
    const session = await this.deps.sessions.loadActive();
    if (session === null) return Either.right({ status: 'guest' });

    const result = await this.deps.auth.renew(session.accessToken);
    if (result.status === 'renewed') {
      await this.deps.sessions.save(result.session);
      return Either.right({ status: 'renewed' });
    }
    if (result.status === 'unauthorized') {
      await this.deps.sessions.clear();
      return Either.right({ status: 'unauthorized' });
    }
    return Either.right({ status: 'unavailable' });
  }
}
