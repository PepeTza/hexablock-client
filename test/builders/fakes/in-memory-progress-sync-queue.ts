import type { IProgressSyncQueue } from '@application/ports/progress-sync-queue';
import type { GameId } from '@domain/progress/player-progress';

/** Fake: the queue of variants whose progress waits to be synced. It can be told to fail. */
export class InMemoryProgressSyncQueue implements IProgressSyncQueue {
  private readonly queued: GameId[] = [];
  private error: Error | null = null;

  failWith(error: Error): void {
    this.error = error;
  }

  enqueue(gameId: GameId): Promise<void> {
    if (this.error !== null) return Promise.reject(this.error);
    this.queued.push(gameId);
    return Promise.resolve();
  }

  games(): readonly GameId[] {
    return [...this.queued];
  }
}
