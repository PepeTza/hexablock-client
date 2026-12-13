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
  private readonly tables: { token: string; table: LeaderboardTable }[] = [];
  private received = 0;

  constructor(
    private readonly accountToken: string,
    private readonly mood: LeaderboardServerMood,
  ) {}

  holding(table: LeaderboardTable): void {
    this.holdingFor(this.accountToken, table);
  }

  /** A table the account that logs in with `accessToken` is shown. */
  holdingFor(accessToken: string, table: LeaderboardTable): void {
    this.tables.push({ token: accessToken, table });
  }

  /** How many requests reached the server, answered or not. */
  requestsReceived(): number {
    return this.received;
  }

  fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult> {
    this.received += 1;
    if (this.mood === 'offline')
      return Promise.resolve({ status: 'unavailable' });
    if (this.mood === 'rejects-token' || !this.knows(accessToken))
      return Promise.resolve({ status: 'unauthorized' });
    const table = this.tables.find(
      (each) =>
        each.token === accessToken &&
        each.table.gameId === query.gameId &&
        each.table.levelId === query.levelId,
    )?.table;
    return Promise.resolve(
      table === undefined ? { status: 'not-found' } : { status: 'ok', table },
    );
  }

  private knows(accessToken: string): boolean {
    return (
      accessToken === this.accountToken ||
      this.tables.some(({ token }) => token === accessToken)
    );
  }
}
