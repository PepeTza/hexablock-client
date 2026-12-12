import type { PendingScore } from '@application/ports/pending-score-store';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';

/** Whose a queued item is: the logged-in player's or another account's. */
export type Owner = 'player' | 'another-account';

/** The account the tests leave data of on the same phone. */
export const ANOTHER_ACCOUNT_ID = 'user-2';

interface BuildData {
  readonly sessionId: string;
  readonly userId: string;
}

/**
 * Object Mother (test data): a finished game's score waiting in the outbox
 * (CU-13). Every actor is static and goes through `build`, the only place
 * that assembles a score and the one that refuses an invalid one.
 */
export class PendingScoreMother {
  /** A Hexa Lines score of the account the tests log in with. */
  static aScoreOfThePlayer(): PendingScore {
    return PendingScoreMother.build({
      sessionId: 'score-1',
      userId: AuthSessionMother.aPlayer().userId,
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
      gameId: 'hexa-lines',
      levelId: null,
      score: 1200,
      seed: 7,
      moveCount: 30,
      durationMs: 90000,
      finishedAt: NOW,
    };
  }
}
