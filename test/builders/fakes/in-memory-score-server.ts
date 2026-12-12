import type { PendingScore } from '@application/ports/pending-score-store';
import type {
  IScoreApi,
  ScoreSubmissionResult,
} from '@application/ports/score-api';

/**
 * Fake: the server's `POST /scores` and its leaderboard, kept in memory. It
 * answers with the scripted results in order (then the last one) and keeps
 * every score it accepted, with the token it came with. A score that comes
 * without the account's token is answered `retry-later`, as a `401` is.
 */
export class InMemoryScoreServer implements IScoreApi {
  private readonly ledger: { score: PendingScore; accessToken: string }[] = [];
  private answered = 0;

  constructor(
    private readonly accountToken: string,
    private readonly results: readonly ScoreSubmissionResult[] = ['accepted'],
  ) {}

  submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult> {
    if (accessToken !== this.accountToken)
      return Promise.resolve('retry-later');
    this.answered += 1;
    const index = Math.min(this.answered, this.results.length) - 1;
    const result = this.results[index] ?? 'accepted';
    if (result === 'accepted') this.ledger.push({ score, accessToken });
    return Promise.resolve(result);
  }

  /** The session ids of every score the leaderboard took, in order. */
  acceptedSessionIds(): readonly string[] {
    return this.ledger.map(({ score }) => score.sessionId);
  }
}
