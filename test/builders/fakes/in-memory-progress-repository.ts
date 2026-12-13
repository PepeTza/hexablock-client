import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { IProgressRepository } from '@application/ports/progress-repository';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

/**
 * Fake: the local progress store, kept in memory. It can start with progress
 * saved before the test, and be told to fail loading, saving or erasing.
 * Like the real store it belongs to the logged-in account: it never has
 * anything unsent, and logging out erases all of it (RN-42).
 */
export class InMemoryProgressRepository
  implements IProgressRepository, IAccountLocalData
{
  private readonly held = new Map<GameId, PlayerProgress>();
  private readonly byGame = new Map<GameId, PlayerProgress>();
  private saveError: Error | null = null;
  private loadError: Error | null = null;
  private eraseError: Error | null = null;
  private readonly onRead = new Map<number, () => void | Promise<void>>();
  private readCount = 0;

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

  failErasingWith(error: Error): void {
    this.eraseError = error;
  }

  /** Fires `action` once on the `nth` `findByGame` call before returning `snapshot`. */
  onNthRead(nth: number, action: () => void | Promise<void>): void {
    this.onRead.set(nth, action);
  }

  async findByGame(gameId: GameId): Promise<PlayerProgress | null> {
    if (this.loadError !== null) throw this.loadError;
    const snapshot = this.byGame.get(gameId) ?? this.held.get(gameId) ?? null;
    this.readCount += 1;
    const hook = this.onRead.get(this.readCount);
    if (hook !== undefined) {
      this.onRead.delete(this.readCount);
      await hook();
    }
    return snapshot;
  }

  save(progress: PlayerProgress): Promise<void> {
    if (this.saveError !== null) return Promise.reject(this.saveError);
    this.byGame.set(progress.gameId, progress);
    return Promise.resolve();
  }

  countUnsent(): Promise<number> {
    return Promise.resolve(0);
  }

  erase(): Promise<void> {
    if (this.eraseError !== null) return Promise.reject(this.eraseError);
    this.held.clear();
    this.byGame.clear();
    return Promise.resolve();
  }

  /** Every progress saved during the test, one per variant. */
  saved(): readonly PlayerProgress[] {
    return [...this.byGame.values()];
  }
}
