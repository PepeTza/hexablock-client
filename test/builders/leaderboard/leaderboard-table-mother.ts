import type { LeaderboardTable } from '@application/ports/leaderboard-api';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';

interface BuildData {
  readonly gameId: GameId;
  readonly levelId: string | null;
}

/**
 * Object Mother (test data): a leaderboard table as the server sends it
 * (CU-14), with the player in second place. Every actor is static and goes
 * through `build`, the only place that assembles a table and the one that
 * refuses an invalid one.
 */
export class LeaderboardTableMother {
  /** The variant's global table (RN-34). */
  static aGlobalTable(gameId: GameId): LeaderboardTable {
    return LeaderboardTableMother.build({ gameId, levelId: null });
  }

  static aLevelTable(gameId: GameId, levelId: string): LeaderboardTable {
    return LeaderboardTableMother.build({ gameId, levelId });
  }

  private static build(data: BuildData): LeaderboardTable {
    if (data.gameId.trim() === '' || data.levelId?.trim() === '') {
      throw new Error('LeaderboardTableMother: refused an invalid table');
    }
    return {
      gameId: data.gameId,
      levelId: data.levelId,
      entries: [
        { rank: 1, username: 'ana', score: 15230, achievedAt: NOW - 3600_000 },
        {
          rank: 2,
          username: AuthSessionMother.aPlayer().username,
          score: 8120,
          achievedAt: NOW - 1800_000,
        },
      ],
      me: { rank: 2, score: 8120 },
      generatedAt: NOW,
    };
  }
}
