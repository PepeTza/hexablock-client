import type {
  ILevelRepository,
  ILevelSummary,
} from '@application/ports/level-repository';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Fake: the published levels, kept in memory. A level can be found by id
 * without being in its variant's list, as when the list is out of date.
 */
export class InMemoryLevelRepository implements ILevelRepository {
  private readonly listed: ILevelSummary[] = [];
  private readonly unlisted: ILevelSummary[] = [];

  add(level: ILevelSummary): void {
    this.listed.push(level);
  }

  addOutsideTheList(level: ILevelSummary): void {
    this.unlisted.push(level);
  }

  findByGame(gameId: GameId): Promise<readonly ILevelSummary[]> {
    return Promise.resolve(
      this.listed.filter((level) => level.gameId === gameId),
    );
  }

  findById(gameId: GameId, levelId: string): Promise<ILevelSummary | null> {
    const found = [...this.listed, ...this.unlisted].find(
      (level) => level.gameId === gameId && level.id === levelId,
    );
    return Promise.resolve(found ?? null);
  }
}
