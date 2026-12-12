import type { PendingScore } from '@application/ports/pending-score-store';
import type { GameId } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';

/** Whose a queued item is: the logged-in player's or another account's. */
export type Owner = 'player' | 'another-account';

/** The account the tests leave data of on the same phone. */
export const ANOTHER_ACCOUNT_ID = 'user-2';

export interface PendingScoreOverrides {
  readonly sessionId?: string;
  readonly score?: number;
}

interface BuildData {
  readonly sessionId: string;
  readonly userId: string;
  readonly gameId?: GameId;
  readonly levelId?: string | null;
  readonly seed?: number | null;
  readonly score?: number;
}

/**
 * Object Mother (test data): a finished game's score waiting in the outbox
 * (CU-13). Every actor is static and goes through `build`, the only place
 * that assembles a score and the one that refuses an invalid one.
 */
export class PendingScoreMother {
  /**
   * A Hexa Lines score of the account the tests log in with: a seed and no
   * level. A score with decimals is a test's condition, so it is accepted.
   */
  static aScoreOfThePlayer(
    overrides: PendingScoreOverrides = {},
  ): PendingScore {
    return PendingScoreMother.build({
      sessionId: overrides.sessionId ?? 'score-1',
      userId: AuthSessionMother.aPlayer().userId,
      score: overrides.score,
    });
  }

  /** A Hexa Fit score of the player: a level and no seed, as `level-score`. */
  static aScoreOfALevel(): PendingScore {
    return PendingScoreMother.build({
      sessionId: 'level-score',
      userId: AuthSessionMother.aPlayer().userId,
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      seed: null,
    });
  }

  /** A score another account left queued on the same phone. */
  static aScoreOfAnotherAccount(): PendingScore {
    return PendingScoreMother.build({
      sessionId: 'other-score',
      userId: ANOTHER_ACCOUNT_ID,
    });
  }

  static ownedBy(owner: Owner): PendingScore {
    return owner === 'player'
      ? PendingScoreMother.aScoreOfThePlayer()
      : PendingScoreMother.aScoreOfAnotherAccount();
  }

  private static build(data: BuildData): PendingScore {
    if (data.sessionId.trim() === '' || data.userId.trim() === '') {
      throw new Error('PendingScoreMother: refused an invalid score');
    }
    return {
      sessionId: data.sessionId,
      userId: data.userId,
      gameId: data.gameId ?? 'hexa-lines',
      levelId: data.levelId ?? null,
      score: data.score ?? 1200,
      seed: data.seed === undefined ? 7 : data.seed,
      moveCount: 30,
      durationMs: 90000,
      finishedAt: NOW,
    };
  }
}
