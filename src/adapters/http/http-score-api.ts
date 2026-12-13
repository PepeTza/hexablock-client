import type { PendingScore } from '@application/ports/pending-score-store';
import type {
  IScoreApi,
  ScoreSubmissionResult,
} from '@application/ports/score-api';

/**
 * Adapter for the API's `POST /scores` (`api-contracts.md` §5). Sends the
 * contract's body with the account's token and turns each answer into a
 * fixed result: `201`/`200` accepted (`200` means this `sessionId` was already
 * received), `401` unauthorized, `422` implausible, `400` invalid; anything
 * else, a timeout or no network means retry later. The server's message is
 * never read (decision 22).
 */
export class HttpScoreApi implements IScoreApi {
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 10000,
  ) {}

  async submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult> {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        this.baseUrl.replace(/\/$/, '') + '/scores',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + accessToken,
          },
          body: JSON.stringify({
            sessionId: score.sessionId,
            gameId: score.gameId,
            levelId: score.levelId,
            score: score.score,
            seed: score.seed,
            moveCount: score.moveCount,
            durationMs: score.durationMs,
            finishedAt: new Date(score.finishedAt).toISOString(),
          }),
          signal: controller.signal,
        },
      );
      if (response.ok) return 'accepted';
      if (response.status === 401) return 'unauthorized';
      if (response.status === 422) return 'implausible';
      if (response.status === 400) return 'invalid';
      return 'retry-later';
    } catch {
      return 'retry-later';
    } finally {
      clearTimeout(deadline);
    }
  }
}
