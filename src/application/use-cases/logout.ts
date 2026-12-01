import { Either } from '../common/either';
import type { IAccountLocalData } from '../ports/account-local-data';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { AsyncCommandService } from './use-case';

/** What the player asked for when logging out (CU-11). */
export interface LogoutCommand {
  /**
   * The player already saw the warning of CU-11 A3 and accepts losing what
   * could not be sent. `false` on the first attempt.
   */
  readonly confirmDataLoss: boolean;
}

/**
 * Outcome of logging out. `confirmation-required` means nothing was deleted:
 * `unsent` items of the account could not reach the server, so the player is
 * warned and asked again (CU-11 A3).
 */
export type LogoutResult =
  | { readonly status: 'logged-out' }
  | { readonly status: 'confirmation-required'; readonly unsent: number };

/** Ports and services injected into `LogoutUseCase` (DIP). */
export interface LogoutDeps {
  readonly sessions: Pick<IAuthSessionStore, 'load' | 'clear'>;
  /**
   * Sends what the account left queued (CU-12, CU-13), already wrapped in
   * their aspects. Run in order before anything is deleted.
   */
  readonly sendQueued: readonly AsyncCommandService<void, unknown>[];
  /** Every store that keeps data of the account on the phone (RN-42). */
  readonly localData: readonly IAccountLocalData[];
}

/**
 * CU-11 log out (RN-42): first sends what the account left queued, then, if
 * something still could not be sent (offline, CU-11 A3), asks the player to
 * confirm before losing it. Once confirmed, or when nothing is left, it
 * deletes the account's data on the phone and the session, so the app
 * returns to guest mode and the next account starts clean (#74).
 *
 * Sending is best-effort: a failed send is the same as being offline, what
 * is left is counted from the stores, not from the senders' reports. The
 * session is cleared last, so if deleting fails the player is still logged in
 * and can try again; nothing of the account is left behind for a guest.
 * Without a stored session (a guest, or a session that cannot be read) there
 * is no account to erase: only the session store is cleared.
 */
export class LogoutUseCase implements AsyncCommandService<
  LogoutCommand,
  LogoutResult
> {
  constructor(private readonly deps: LogoutDeps) {}

  async execute(command: LogoutCommand): Promise<Either<Error, LogoutResult>> {
    const session = await this.deps.sessions.load();
    if (session !== null) {
      for (const send of this.deps.sendQueued)
        await send.execute(undefined).catch(() => undefined);
      const unsent = await this.countUnsent(session.userId);
      if (unsent > 0 && !command.confirmDataLoss)
        return Either.right({ status: 'confirmation-required', unsent });
      for (const store of this.deps.localData)
        await store.erase(session.userId);
    }
    await this.deps.sessions.clear();
    return Either.right({ status: 'logged-out' });
  }

  private async countUnsent(userId: string): Promise<number> {
    let unsent = 0;
    for (const store of this.deps.localData)
      unsent += await store.countUnsent(userId);
    return unsent;
  }
}
