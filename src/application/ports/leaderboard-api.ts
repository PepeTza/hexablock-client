import type { GameId } from '@domain/progress/player-progress';

/**
 * Which table to read (CU-14): the variant and, in level-based variants, a
 * level. `levelId: null` is the global table (RN-34).
 */
export interface LeaderboardQuery {
  readonly gameId: GameId;
  readonly levelId: string | null;
}

/** One row of the top 50 (D-12). `achievedAt` is epoch milliseconds. */
export interface LeaderboardEntry {
  readonly rank: number;
  readonly username: string;
  readonly score: number;
  readonly achievedAt: number;
}

/** The caller's own position, even outside the top 50. */
export interface LeaderboardPosition {
  readonly rank: number;
  readonly score: number;
}

/**
 * A leaderboard table as the application sees it. `me` is `null` when the
 * player has no score in this table (CU-14 A3). `generatedAt` is epoch
 * milliseconds.
 */
export interface LeaderboardTable {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly entries: readonly LeaderboardEntry[];
  readonly me: LeaderboardPosition | null;
  readonly generatedAt: number;
}

/**
 * What the server answered to `GET /leaderboard/{gameId}?levelId=`
 * (`api-contracts.md` §5): the table, `unauthorized` (`401`, CU-11 A5),
 * `not-found` (`400` level not valid for the game, `404` unknown level) or
 * `unavailable` (`5xx`, timeout, no network or an unreadable answer).
 */
export type LeaderboardFetchResult =
  | { readonly status: 'ok'; readonly table: LeaderboardTable }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'not-found' }
  | { readonly status: 'unavailable' };

/** Port (DIP): the API's leaderboard endpoint (CU-14). */
export interface ILeaderboardApi {
  fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult>;
}
