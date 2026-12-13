import type { GameId } from '@domain/progress/player-progress';

/**
 * Serializes local progress updates per variant (`GameId`) so use cases that
 * read, merge or evaluate, and save back (`FinishGameUseCase`,
 * `SyncProgressUseCase`, `PullProgressUseCase`) never interleave and overwrite
 * each other (CU-07, CU-11, CU-12).
 */
export class ProgressUpdateQueue {
  private readonly tails = new Map<GameId, Promise<unknown>>();

  /**
   * Runs `task` after every earlier queued update for `gameId` has settled.
   * Updates for different variants run without blocking each other, and a
   * failed task never blocks later updates for the same variant.
   */
  run<T>(gameId: GameId, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(gameId) ?? Promise.resolve();
    const current = previous.then(() => task());
    const settled = current
      .catch(() => undefined)
      .finally(() => {
        if (this.tails.get(gameId) === settled) {
          this.tails.delete(gameId);
        }
      });
    this.tails.set(gameId, settled);
    return current;
  }
}
