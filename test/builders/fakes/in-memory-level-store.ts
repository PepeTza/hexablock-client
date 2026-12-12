import type { ILevelStore } from '@application/ports/level-store';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';

/** Fake: the levels downloaded to the phone, kept in memory in the order stored. */
export class InMemoryLevelStore implements ILevelStore {
  private readonly stored: LevelDefinition[] = [];

  /** Levels that were already downloaded before the test. */
  holding(levels: readonly LevelDefinition[]): void {
    this.stored.push(...levels);
  }

  findByGame(gameId: GameId): Promise<readonly LevelDefinition[]> {
    return Promise.resolve(
      this.stored.filter((level) => level.gameId === gameId),
    );
  }

  append(levels: readonly LevelDefinition[]): Promise<void> {
    this.stored.push(...levels);
    return Promise.resolve();
  }

  /** The id of every level on the phone, in the order stored. */
  ids(): readonly string[] {
    return this.stored.map((level) => level.id);
  }
}
