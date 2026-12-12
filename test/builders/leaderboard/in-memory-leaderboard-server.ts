import type {
  ILeaderboardApi,
  LeaderboardFetchResult,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';

/** How the server answers every request, whatever it is asked. */
export type LeaderboardServerMood = 'answers' | 'offline' | 'rejects-token';

/**
 * Fake: the server's leaderboard endpoint (CU-14), with its tables in
 * memory. It answers only the account's token, and a query with no table is
 * `not-found`.
 */
export class InMemoryLeaderboardServer implements ILeaderboardApi {
  private readonly tables: LeaderboardTable[] = [];

  constructor(
    private readonly accountToken: string,
    private readonly mood: LeaderboardServerMood,
  ) {}

  holding(table: LeaderboardTable): void {
    this.tables.push(table);
  }

  fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult> {
    if (this.mood === 'offline')
      return Promise.resolve({ status: 'unavailable' });
    if (this.mood === 'rejects-token' || accessToken !== this.accountToken)
      return Promise.resolve({ status: 'unauthorized' });
    const table = this.tables.find(
      (each) => each.gameId === query.gameId && each.levelId === query.levelId,
    );
    return Promise.resolve(
      table === undefined ? { status: 'not-found' } : { status: 'ok', table },
    );
  }
}
