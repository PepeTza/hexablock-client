import type { PendingScore } from '@application/ports/pending-score-store';
import type {
  IScoreApi,
  ScoreSubmissionResult,
} from '@application/ports/score-api';

/**
 * Fake: the server's `POST /scores` and its leaderboard, kept in memory. It
 * answers with the scripted results in order (then the last one) and keeps
 * the session id of every score it accepted. A score that comes
 * without the account's token is answered `unauthorized`, as a `401` is.
 */
export class InMemoryScoreServer implements IScoreApi {
  private readonly accepted: string[] = [];
  private answered = 0;
  private readonly waiters: { count: number; resolve: () => void }[] = [];

  constructor(
    private readonly accountToken: string,
    private readonly results: readonly ScoreSubmissionResult[] = ['accepted'],
  ) {}

  submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult> {
    if (accessToken !== this.accountToken)
      return Promise.resolve('unauthorized');
    this.answered += 1;
    this.wakeWaiters();
    const index = Math.min(this.answered, this.results.length) - 1;
    const result = this.results[index] ?? 'accepted';
    if (result === 'accepted') this.accepted.push(score.sessionId);
    return Promise.resolve(result);
  }

  /** Resolves once the server answered `count` scores of the account, without timers. */
  untilAnswered(count: number): Promise<void> {
    if (this.answered >= count) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push({ count, resolve }));
  }

  /** The session ids of every score the leaderboard took, in order. */
  acceptedSessionIds(): readonly string[] {
    return [...this.accepted];
  }

  /** How many requests reached the server with a matching token. */
  callsReceived(): number {
    return this.answered;
  }

  private wakeWaiters(): void {
    for (const waiter of this.waiters.splice(0)) {
      if (this.answered >= waiter.count) waiter.resolve();
      else this.waiters.push(waiter);
    }
  }
}
