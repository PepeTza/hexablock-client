import type {
  IPendingScoreStore,
  PendingScore,
} from '@application/ports/pending-score-store';

/**
 * Outbox of scores kept in memory: they are lost if the app closes before
 * they are sent. Replaced by a persistent adapter once the local storage of
 * #40 (D-06) exists; nothing else changes.
 */
export class InMemoryPendingScoreStore implements IPendingScoreStore {
  private scores: readonly PendingScore[] = [];

  add(score: PendingScore): Promise<void> {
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
