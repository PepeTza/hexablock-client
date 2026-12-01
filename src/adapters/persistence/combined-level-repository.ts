import type {
  ILevelRepository,
  ILevelSummary,
} from '@application/ports/level-repository';
import type { GameId } from '@domain/progress/player-progress';

/** A source of levels that can list a variant's levels. */
export type LevelSource = Pick<ILevelRepository, 'findByGame'>;

/**
 * Composite: shows several level sources as one `ILevelRepository` (RN-38):
 * the levels bundled with the app, then those downloaded from the server.
 * Published levels are identified by their place in the order (RN-37), so
 * two sources with a level at the same `order` list it once, and the later
 * source wins: a downloaded level replaces the bundled copy or a temporary
 * fixture at its place. Level selection and starting a game read through it
 * without knowing where each level came from.
 */
export class CombinedLevelRepository implements ILevelRepository {
  private readonly sources: readonly LevelSource[];

  constructor(...sources: readonly LevelSource[]) {
    this.sources = sources;
  }

  async findByGame(gameId: GameId): Promise<readonly ILevelSummary[]> {
    const byOrder = new Map<number, ILevelSummary>();
    for (const source of this.sources)
      for (const level of await source.findByGame(gameId))
        byOrder.set(level.order, level);
    return [...byOrder.values()].sort((a, b) => a.order - b.order);
  }

  async findById(
    gameId: GameId,
    levelId: string,
  ): Promise<ILevelSummary | null> {
    const levels = await this.findByGame(gameId);
    return levels.find((level) => level.id === levelId) ?? null;
  }
}
