import type { IAuthSessionStore } from '@application/ports/auth-session-store';
import type { IIdGenerator } from '@application/ports/id-generator';
import type { IClock } from '@application/ports/logger';
import type { IPendingScoreStore } from '@application/ports/pending-score-store';
import type { IScoreSubmissionQueue } from '@application/ports/score-submission-queue';
import type { SubmitPendingScoresReport } from '@application/use-cases/submit-pending-scores';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/** Dependencies of `ScoreSubmissionQueue`, wired in the composition root. */
export interface ScoreSubmissionQueueDeps {
  readonly pending: IPendingScoreStore;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly ids: IIdGenerator;
  readonly clock: IClock;
  readonly submit: AsyncCommandService<void, SubmitPendingScoresReport>;
}

/**
 * Outbox for scores (CU-07 step 4, CU-13): stores the finished game first,
 * with a new `sessionId` (idempotency, CU-13 A4), the time it finished and
 * the account that played it, and then starts sending without waiting for
 * it, so finishing a game never waits on the network (RF-27). Guests queue
 * nothing (CU-07 A2).
 */
export class ScoreSubmissionQueue implements IScoreSubmissionQueue {
  constructor(private readonly deps: ScoreSubmissionQueueDeps) {}

  async enqueue(summary: FinishedGameSummary): Promise<void> {
    const session = await this.deps.sessions.load();
    if (session === null) return;
    await this.deps.pending.add({
      sessionId: this.deps.ids.next(),
      userId: session.userId,
      gameId: summary.gameId,
      levelId: summary.levelId,
      score: summary.score,
      seed: summary.seed,
      moveCount: summary.moveCount,
      durationMs: summary.durationMs,
      finishedAt: this.deps.clock.now(),
    });
    void this.deps.submit.execute().catch(() => undefined);
  }
}
