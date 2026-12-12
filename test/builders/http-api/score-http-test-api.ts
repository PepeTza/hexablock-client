import { HttpScoreApi } from '@adapters/http/http-score-api';
import type { ScoreSubmissionResult } from '@application/ports/score-api';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';
import { BASE_URL, HttpAdapterTestAPI } from './http-adapter-test-api';

/**
 * Testing API: `HttpScoreApi` (`POST /scores`). `when` sends the player's
 * queued score of `PendingScoreMother` with the player's token.
 */
export class ScoreHttpTestAPI extends HttpAdapterTestAPI<ScoreSubmissionResult> {
  whenTheScoreIsSent(): Promise<this> {
    return this.call(() =>
      new HttpScoreApi(BASE_URL, this.server.request).submit(
        PendingScoreMother.aScoreOfThePlayer(),
        AuthSessionMother.aPlayer().accessToken,
      ),
    );
  }

  /** The body is the contract's: the score with its finish time as ISO text. */
  thenTheScoreWasSentAsTheContract(): this {
    const score = PendingScoreMother.aScoreOfThePlayer();
    return this.thenTheBodySentWas({
      sessionId: score.sessionId,
      gameId: score.gameId,
      levelId: score.levelId,
      score: score.score,
      seed: score.seed,
      moveCount: score.moveCount,
      durationMs: score.durationMs,
      finishedAt: new Date(score.finishedAt).toISOString(),
    });
  }

  thenTheAnswerIs(result: ScoreSubmissionResult): this {
    expect(this.theResult()).toBe(result);
    return this;
  }
}
