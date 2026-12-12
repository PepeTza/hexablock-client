import type { IProgressRepository } from '@application/ports/progress-repository';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

/**
 * Fake: the local progress store, kept in memory. It can start with progress
 * saved before the test, and be told to fail loading or saving.
 */
export class InMemoryProgressRepository implements IProgressRepository {
  private readonly held = new Map<GameId, PlayerProgress>();
  private readonly byGame = new Map<GameId, PlayerProgress>();
  private saveError: Error | null = null;
  private loadError: Error | null = null;

  /** Progress that was already saved before the test: `saved()` leaves it out. */
  holding(progress: PlayerProgress): void {
    this.held.set(progress.gameId, progress);
  }

  failSavingWith(error: Error): void {
    this.saveError = error;
  }

  failLoadingWith(error: Error): void {
    this.loadError = error;
  }

  findByGame(gameId: GameId): Promise<PlayerProgress | null> {
    if (this.loadError !== null) return Promise.reject(this.loadError);
    return Promise.resolve(
      this.byGame.get(gameId) ?? this.held.get(gameId) ?? null,
    );
  }

  save(progress: PlayerProgress): Promise<void> {
    if (this.saveError !== null) return Promise.reject(this.saveError);
    this.byGame.set(progress.gameId, progress);
    return Promise.resolve();
  }

  /** Every progress saved during the test, one per variant. */
  saved(): readonly PlayerProgress[] {
    return [...this.byGame.values()];
  }
}
