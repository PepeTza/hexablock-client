import type { IScoreSubmissionQueue } from '@application/ports/score-submission-queue';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/** Fake: the queue of scores waiting for the leaderboard. It can be told to fail. */
export class InMemoryScoreSubmissionQueue implements IScoreSubmissionQueue {
  private readonly queued: FinishedGameSummary[] = [];
  private error: Error | null = null;

  failWith(error: Error): void {
    this.error = error;
  }

  enqueue(summary: FinishedGameSummary): Promise<void> {
    if (this.error !== null) return Promise.reject(this.error);
    this.queued.push(summary);
    return Promise.resolve();
  }

  scores(): readonly FinishedGameSummary[] {
    return [...this.queued];
  }
}
