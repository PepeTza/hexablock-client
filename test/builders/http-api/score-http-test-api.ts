import { HttpScoreApi } from '@adapters/http/http-score-api';
import type { ScoreSubmissionResult } from '@application/ports/score-api';

import { AuthSessionMother } from '../auth-session/auth-session-mother';
import { PendingScoreMother } from '../score-submission/pending-score-mother';
import {
  type ContractAnswer,
  HttpAdapterTestAPI,
  httpClientFor,
} from './http-adapter-test-api';

/**
 * Testing API: `HttpScoreApi` (`POST /scores`). The server answers only with
 * a status; `when` sends the player's queued score of `PendingScoreMother`
 * with the player's token.
 */
export class ScoreHttpTestAPI extends HttpAdapterTestAPI<ScoreSubmissionResult> {
  constructor() {
    super({ kind: 'status', status: 201 });
  }

  whenTheScoreIsSent(): Promise<this> {
    return this.call((request) =>
      new HttpScoreApi(httpClientFor(request)).submit(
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

  protected contractOf(answer: never): ContractAnswer {
    return answer;
  }
}
