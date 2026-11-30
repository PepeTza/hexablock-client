import type {
  IPendingScoreStore,
  PendingScore,
} from '@application/ports/pending-score-store';

/**
 * Outbox of scores kept in memory, used by the queue and use case tests. The
 * app uses `SqlitePendingScoreStore` (D-06).
 */
export class InMemoryPendingScoreStore implements IPendingScoreStore {
  private scores: readonly PendingScore[] = [];

  add(score: PendingScore): Promise<void> {
    if (this.scores.some((each) => each.sessionId === score.sessionId)) {
      return Promise.resolve();
    }
    this.scores = [...this.scores, score];
    return Promise.resolve();
  }

  list(): Promise<readonly PendingScore[]> {
    return Promise.resolve(this.scores);
  }

  remove(sessionId: string): Promise<void> {
    this.scores = this.scores.filter((each) => each.sessionId !== sessionId);
    return Promise.resolve();
  }
}
