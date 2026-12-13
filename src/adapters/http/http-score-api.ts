import type { PendingScore } from '@application/ports/pending-score-store';
import type {
  IScoreApi,
  ScoreSubmissionResult,
} from '@application/ports/score-api';

import type { HttpClient } from './http-client';

/**
 * Adapter for the API's `POST /scores` (`api-contracts.md` §5). Sends the
 * contract's body with the account's token and turns each answer into a
 * fixed result: `201`/`200` accepted (`200` means this `sessionId` was already
 * received), `401` unauthorized, `422` implausible, `400` invalid; anything
 * else, a timeout or no network means retry later. The server's message is
 * never read (decision 22).
 */
export class HttpScoreApi implements IScoreApi {
  constructor(private readonly client: HttpClient) {}

  async submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult> {
    const answer = await this.client.send({
      method: 'POST',
      path: '/scores',
      accessToken,
      body: {
        sessionId: score.sessionId,
        gameId: score.gameId,
        levelId: score.levelId,
        score: score.score,
        seed: score.seed,
        moveCount: score.moveCount,
        durationMs: score.durationMs,
        finishedAt: new Date(score.finishedAt).toISOString(),
      },
    });
    if (answer.kind === 'unreachable') return 'retry-later';
    if (answer.ok) return 'accepted';
    if (answer.status === 401) return 'unauthorized';
    if (answer.status === 422) return 'implausible';
    if (answer.status === 400) return 'invalid';
    return 'retry-later';
  }
}
