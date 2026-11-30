import type {
  ILeaderboardApi,
  LeaderboardFetchResult,
  LeaderboardQuery,
  LeaderboardTable,
} from '@application/ports/leaderboard-api';
import type { IClock } from '@application/ports/logger';

import { NOW } from './auth-test-builder';

/** Object Mother / Test Doubles for the leaderboard port (CU-14). */

export function aLeaderboardTable(
  overrides: Partial<LeaderboardTable> = {},
): LeaderboardTable {
  return {
    gameId: 'hexa-lines',
    levelId: null,
    entries: [
      { rank: 1, username: 'ana', score: 15230, achievedAt: NOW - 3600_000 },
      {
        rank: 2,
        username: 'test_player',
        score: 8120,
        achievedAt: NOW - 1800_000,
      },
    ],
    me: { rank: 2, score: 8120 },
    generatedAt: NOW,
    ...overrides,
  };
}

/** Fake `ILeaderboardApi`: records every query and token, returns queued results. */
export class FakeLeaderboardApi implements ILeaderboardApi {
  readonly calls: {
    readonly query: LeaderboardQuery;
    readonly accessToken: string;
  }[] = [];

  private readonly answers: LeaderboardFetchResult[];

  constructor(
    answers: LeaderboardFetchResult | readonly LeaderboardFetchResult[] = {
      status: 'ok',
      table: aLeaderboardTable(),
    },
  ) {
    this.answers = 'status' in answers ? [answers] : [...answers];
  }

  fetch(
    query: LeaderboardQuery,
    accessToken: string,
  ): Promise<LeaderboardFetchResult> {
    this.calls.push({ query, accessToken });
    const next =
      this.answers.length > 1 ? this.answers.shift() : this.answers[0];
    return Promise.resolve(next ?? { status: 'unavailable' });
  }
}

/** Controllable clock for testing cache expiry without real timers. */
export class SteppingClock implements IClock {
  constructor(private current: number = NOW) {}

  now(): number {
    return this.current;
  }

  advance(ms: number): void {
    this.current += ms;
  }
}
