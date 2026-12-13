import type { LeaderboardTable } from '@application/ports/leaderboard-api';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';

type Entry = LeaderboardTable['entries'][number];

interface BuildData {
  readonly gameId: GameId;
  readonly levelId: string | null;
  readonly entries?: readonly Entry[];
  readonly me?: LeaderboardTable['me'];
}

/** The rank of the player in the default table. */
export const PLAYER_RANK = 2;

/** The rank of the player in the table that leaves them out of its top. */
export const PLAYER_RANK_OUTSIDE_THE_TOP = 74;

const ANA: Entry = {
  rank: 1,
  username: 'ana',
  score: 15230,
  achievedAt: NOW - 3600_000,
};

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

  /** A global table whose top leaves the player out, at rank 74. */
  static aTableWithThePlayerOutsideTheTop(gameId: GameId): LeaderboardTable {
    return LeaderboardTableMother.build({
      gameId,
      levelId: null,
      entries: [ANA],
      me: { rank: PLAYER_RANK_OUTSIDE_THE_TOP, score: 1200 },
    });
  }

  /** A global table where the player has no score yet. */
  static aTableWithoutTheirScore(gameId: GameId): LeaderboardTable {
    return LeaderboardTableMother.build({
      gameId,
      levelId: null,
      entries: [ANA],
      me: null,
    });
  }

  /** A global table nobody has scored in yet. */
  static anEmptyTable(gameId: GameId): LeaderboardTable {
    return LeaderboardTableMother.build({
      gameId,
      levelId: null,
      entries: [],
      me: null,
    });
  }

  private static build(data: BuildData): LeaderboardTable {
    const entries = data.entries ?? [
      ANA,
      {
        rank: PLAYER_RANK,
        username: AuthSessionMother.aPlayer().username,
        score: 8120,
        achievedAt: NOW - 1800_000,
      },
    ];
    const ranked = entries.every((entry, index) => entry.rank === index + 1);
    if (data.gameId.trim() === '' || data.levelId?.trim() === '' || !ranked) {
      throw new Error('LeaderboardTableMother: refused an invalid table');
    }
    return {
      gameId: data.gameId,
      levelId: data.levelId,
      entries,
      me: data.me === undefined ? { rank: PLAYER_RANK, score: 8120 } : data.me,
      generatedAt: NOW,
    };
  }
}
