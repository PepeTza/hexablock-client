import type {
  ILevelRepository,
  ILevelSummary,
} from '@application/ports/level-repository';
import type { GameId } from '@domain/progress/player-progress';

/** A source of levels that can list a variant's levels. */
export type LevelSource = Pick<ILevelRepository, 'findByGame'>;

/**
 * Composite: shows several level sources as one `ILevelRepository` (RN-38):
 * the levels bundled with the app first, then those downloaded from the
 * server. A level present in more than one source (the bundled copy of a
 * published level, downloaded again) is listed once, from the first source.
 * Level selection and starting a game read through it without knowing where
 * each level came from.
 */
export class CombinedLevelRepository implements ILevelRepository {
  private readonly sources: readonly LevelSource[];

  constructor(...sources: readonly LevelSource[]) {
    this.sources = sources;
  }

  async findByGame(gameId: GameId): Promise<readonly ILevelSummary[]> {
    const seen = new Set<string>();
    const combined: ILevelSummary[] = [];
    for (const source of this.sources)
      for (const level of await source.findByGame(gameId))
        if (!seen.has(level.id)) {
          seen.add(level.id);
          combined.push(level);
        }
    return combined;
  }

  async findById(
    gameId: GameId,
    levelId: string,
  ): Promise<ILevelSummary | null> {
    const levels = await this.findByGame(gameId);
    return levels.find((level) => level.id === levelId) ?? null;
  }
}
