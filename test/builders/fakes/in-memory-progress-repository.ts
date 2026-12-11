import type { IProgressRepository } from '@application/ports/progress-repository';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

/** Fake: the local progress store, kept in memory. It can be told to fail saving. */
export class InMemoryProgressRepository implements IProgressRepository {
  private readonly byGame = new Map<GameId, PlayerProgress>();
  private saveError: Error | null = null;

  failSavingWith(error: Error): void {
    this.saveError = error;
  }

  findByGame(gameId: GameId): Promise<PlayerProgress | null> {
    return Promise.resolve(this.byGame.get(gameId) ?? null);
  }

  save(progress: PlayerProgress): Promise<void> {
    if (this.saveError !== null) return Promise.reject(this.saveError);
    this.byGame.set(progress.gameId, progress);
    return Promise.resolve();
  }

  /** Every progress saved so far, one per variant. */
  saved(): readonly PlayerProgress[] {
    return [...this.byGame.values()];
  }
}
