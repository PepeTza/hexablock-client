import type {
  ILevelRepository,
  ILevelSummary,
} from '@application/ports/level-repository';
import type { ILogger } from '@application/ports/logger';
import type { GameId } from '@domain/progress/player-progress';

/** A source of levels that can list a variant's levels. */
export type LevelSource<TLevel extends ILevelSummary = ILevelSummary> = Pick<
  ILevelRepository<TLevel>,
  'findByGame'
>;

/**
 * Composite: shows several level sources as one `ILevelRepository` (RN-38):
 * the levels bundled with the app, then those downloaded from the server.
 * Published levels keep their immutable `id` identity (RN-37): the first
 * source to provide an `id` or `order` keeps both, so saved player progress
 * keyed by `id` is never orphaned by a conflicting later entry. Exact `(id,
 * order)` overlaps are deduplicated silently; real conflicts (`order` or `id`
 * clashes) are ignored and reported when a conflict logger is attached. It
 * keeps the type of its sources' levels (`TLevel`), so sources of whole
 * `LevelDefinition`s give whole levels, spec included, without a cast.
 */
export class CombinedLevelRepository<
  TLevel extends ILevelSummary = ILevelSummary,
> implements ILevelRepository<TLevel> {
  private readonly sources: readonly LevelSource<TLevel>[];
  private conflictLogger: Pick<ILogger, 'warn'> | undefined;

  constructor(...sources: readonly LevelSource<TLevel>[]) {
    this.sources = sources;
  }

  /** Attaches a logger to report conflicting level `id` or `order` entries. */
  static withConflictLogger<TLevel extends ILevelSummary = ILevelSummary>(
    logger: Pick<ILogger, 'warn'>,
    ...sources: readonly LevelSource<TLevel>[]
  ): CombinedLevelRepository<TLevel> {
    const repository = new CombinedLevelRepository(...sources);
    repository.conflictLogger = logger;
    return repository;
  }

  async findByGame(gameId: GameId): Promise<readonly TLevel[]> {
    const byOrder = new Map<number, TLevel>();
    const byId = new Map<string, TLevel>();
    for (const source of this.sources) {
      for (const level of await source.findByGame(gameId)) {
        const existingById = byId.get(level.id);
        const existingByOrder = byOrder.get(level.order);
        if (existingById !== undefined || existingByOrder !== undefined) {
          if (
            existingById !== undefined &&
            existingByOrder !== undefined &&
            existingById.id === existingByOrder.id
          ) {
            continue;
          }
          const existing = existingByOrder ?? existingById;
          this.conflictLogger?.warn('Ignoring conflicting level entry', {
            gameId,
            incomingId: level.id,
            incomingOrder: level.order,
            existingId: existing?.id,
            existingOrder: existing?.order,
          });
          continue;
        }
        byId.set(level.id, level);
        byOrder.set(level.order, level);
      }
    }
    return [...byOrder.values()].sort((a, b) => a.order - b.order);
  }

  async findById(gameId: GameId, levelId: string): Promise<TLevel | null> {
    const levels = await this.findByGame(gameId);
    return levels.find((level) => level.id === levelId) ?? null;
  }
}
