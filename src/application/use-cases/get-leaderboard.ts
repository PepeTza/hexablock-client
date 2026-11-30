import { Either } from '../common/either';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import { isSessionExpired } from '../ports/auth-session-store';
import type {
  ILeaderboardApi,
  LeaderboardQuery,
  LeaderboardTable,
} from '../ports/leaderboard-api';
import type { IClock } from '../ports/logger';
import type { AsyncCommandService } from './use-case';

/**
 * What the player gets when opening a leaderboard (CU-14): the table with
 * their username, so their row can be highlighted, or why there is none:
 * `guest` (A1), `session-expired` (CU-11 A5), `not-found` (the level has no
 * table) or `offline` (A2, without the stored copy yet).
 */
export type LeaderboardResult =
  | {
      readonly status: 'ok';
      readonly table: LeaderboardTable;
      readonly username: string;
    }
  | { readonly status: 'guest' }
  | { readonly status: 'session-expired' }
  | { readonly status: 'not-found' }
  | { readonly status: 'offline' };

/** Ports injected into `GetLeaderboardUseCase` (DIP). */
export interface GetLeaderboardDeps {
  readonly api: ILeaderboardApi;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly clock: IClock;
}

/**
 * CU-14: reads a variant's global or per-level leaderboard with the
 * account's token. The authorization aspect stops guests before this runs
 * (RN-35); the session is read here only for the token and the username, and
 * a missing one is still answered as `guest`, never as an error.
 */
export class GetLeaderboardUseCase implements AsyncCommandService<
  LeaderboardQuery,
  LeaderboardResult
> {
  constructor(private readonly deps: GetLeaderboardDeps) {}

  async execute(
    query: LeaderboardQuery,
  ): Promise<Either<Error, LeaderboardResult>> {
    const session = await this.deps.sessions.load();
    if (session === null || isSessionExpired(session, this.deps.clock.now()))
      return Either.right({ status: 'guest' });

    const answer = await this.deps.api.fetch(query, session.accessToken);
    switch (answer.status) {
      case 'ok':
        return Either.right({
          status: 'ok',
          table: answer.table,
          username: session.username,
        });
      case 'unauthorized':
        return Either.right({ status: 'session-expired' });
      case 'not-found':
        return Either.right({ status: 'not-found' });
      case 'unavailable':
        return Either.right({ status: 'offline' });
    }
  }
}
