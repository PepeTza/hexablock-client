import type {
  ILevelRepository,
  ILevelSummary,
} from '@application/ports/level-repository';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Fake: the published levels, kept in memory: summaries by default, or whole
 * levels with their spec. A level can be found by id without being in its
 * variant's list, as when the list is out of date.
 */
export class InMemoryLevelRepository<
  TLevel extends ILevelSummary = ILevelSummary,
> implements ILevelRepository<TLevel> {
  private readonly listed: TLevel[] = [];
  private readonly unlisted: TLevel[] = [];

  add(level: TLevel): void {
    this.listed.push(level);
  }

  addOutsideTheList(level: TLevel): void {
    this.unlisted.push(level);
  }

  findByGame(gameId: GameId): Promise<readonly TLevel[]> {
    return Promise.resolve(
      this.listed.filter((level) => level.gameId === gameId),
    );
  }

  findById(gameId: GameId, levelId: string): Promise<TLevel | null> {
    const found = [...this.listed, ...this.unlisted].find(
      (level) => level.gameId === gameId && level.id === levelId,
    );
    return Promise.resolve(found ?? null);
  }
}
