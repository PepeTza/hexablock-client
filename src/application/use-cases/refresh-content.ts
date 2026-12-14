import { BOARD_CONFIG_GAMES } from '@domain/content/board-config';
import type { ContentRefreshed } from '@domain/content/content-events';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ILevelValidator } from '@domain/content/level-validator';
import type { IVariantFactory } from '@domain/engine/game/variant-factory';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import type { IBoardConfigApi } from '../ports/board-config-api';
import type { IBoardConfigStore } from '../ports/board-config-store';
import type { IEventBus } from '../ports/event-bus';
import type { ILevelCatalogApi } from '../ports/level-catalog-api';
import type { ILevelStore } from '../ports/level-store';
import type { ILogger } from '../ports/logger';
import type { ISeedConfigApi } from '../ports/seed-config-api';
import type { ISeedConfigStore } from '../ports/seed-config-store';
import type { AsyncCommandService } from './use-case';

/** What one refresh brought to the phone. */
export interface RefreshContentReport {
  readonly levelsStored: number;
  /** Variants whose series stopped at an invalid level (CU-15 A2). */
  readonly seriesStopped: number;
  readonly seedConfigsReplaced: number;
  /** Games whose cached board radius changed (#348). */
  readonly boardConfigsReplaced: number;
  /** Downloads that could not reach the server (CU-15 A1). */
  readonly unreachable: number;
}

/** What the refresh needs to know about each variant: whether it has levels or a seed. */
export type RefreshableVariant = Pick<
  IVariantFactory,
  'gameId' | 'usesLevels' | 'usesSeed'
>;

/** Ports injected into `RefreshContentUseCase` (DIP). */
export interface RefreshContentDeps {
  readonly variants: readonly RefreshableVariant[];
  readonly levelApi: ILevelCatalogApi;
  readonly levels: ILevelStore;
  /**
   * The validator of each variant with levels (D-16). A variant without one
   * gets no levels: the game never stores a level it cannot check.
   */
  readonly validators: ReadonlyMap<GameId, ILevelValidator>;
  readonly seedApi: ISeedConfigApi;
  readonly seedConfigs: ISeedConfigStore;
  readonly boardApi: IBoardConfigApi;
  readonly boardConfigs: IBoardConfigStore;
  readonly events: IEventBus;
  readonly logger: ILogger;
}

/**
 * CU-15 refresh content: for each variant with levels, downloads only the
 * levels after the last one stored (`after`), builds each with the
 * `LevelBuilder` and checks it with the variant's validator, and stores the
 * valid ones on the phone (RN-38). The first invalid level stops the series:
 * the valid levels before it are stored and the rest wait, because storing a
 * later one would leave it locked forever (A2). For each variant with a seed,
 * replaces the stored seed configuration with the downloaded one, which
 * applies from the next game (A3). For each variant whose board size is
 * server config (`BOARD_CONFIG_GAMES`, #348), caches the downloaded radius
 * the same way. Without network the phone keeps what it
 * has (A1). Publishes `ContentRefreshed` when something changed (step 6).
 *
 * Which variants have levels or a seed comes from their factories, so a new
 * variant is refreshed without changing this class (OCP).
 */
export class RefreshContentUseCase implements AsyncCommandService<
  void,
  RefreshContentReport
> {
  constructor(private readonly deps: RefreshContentDeps) {}

  async execute(): Promise<Either<Error, RefreshContentReport>> {
    let levelsStored = 0;
    let seriesStopped = 0;
    let seedConfigsReplaced = 0;
    let boardConfigsReplaced = 0;
    let unreachable = 0;
    const changed = new Set<GameId>();

    for (const variant of this.deps.variants) {
      if (variant.usesLevels) {
        const result = await this.refreshLevels(variant.gameId);
        if (result === 'unreachable') unreachable += 1;
        else {
          levelsStored += result.stored;
          if (result.stopped) seriesStopped += 1;
          if (result.stored > 0) changed.add(variant.gameId);
        }
      }
      if (variant.usesSeed) {
        const download = await this.deps.seedApi.fetch(variant.gameId);
        if (download.status === 'unavailable') unreachable += 1;
        else {
          const replaced = await this.deps.seedConfigs.replace(
            variant.gameId,
            download.entries,
          );
          if (replaced) {
            seedConfigsReplaced += 1;
            changed.add(variant.gameId);
          }
        }
      }
      if (BOARD_CONFIG_GAMES.includes(variant.gameId)) {
        const download = await this.deps.boardApi.fetch(variant.gameId);
        if (download.status === 'unavailable') unreachable += 1;
        else if (
          await this.deps.boardConfigs.replace(variant.gameId, download.radius)
        ) {
          boardConfigsReplaced += 1;
          changed.add(variant.gameId);
        }
      }
    }

    if (changed.size > 0) {
      const refreshed: ContentRefreshed = {
        type: 'ContentRefreshed',
        gameIds: [...changed],
      };
      this.deps.events.publish(refreshed);
    }
    return Either.right({
      levelsStored,
      seriesStopped,
      seedConfigsReplaced,
      boardConfigsReplaced,
      unreachable,
    });
  }

  private async refreshLevels(
    gameId: GameId,
  ): Promise<'unreachable' | { stored: number; stopped: boolean }> {
    const stored = await this.deps.levels.findByGame(gameId);
    const after = stored.reduce(
      (last, level) => Math.max(last, level.order),
      0,
    );
    const knownIds = new Map<string, number>(
      stored.map((level) => [level.id, level.order]),
    );
    const knownOrders = new Map<number, string>(
      stored.map((level) => [level.order, level.id]),
    );
    const download = await this.deps.levelApi.fetchAfter(gameId, after);
    if (download.status === 'unavailable') return 'unreachable';

    const accepted: LevelDefinition[] = [];
    let last = after;
    for (const data of download.levels) {
      const checked = this.check(data, gameId, last, knownIds, knownOrders);
      if (checked.isLeft()) {
        this.deps.logger.warn('Level refresh stopped at an invalid level', {
          gameId,
          after: last,
          reason: checked.value,
        });
        await this.store(accepted);
        return { stored: accepted.length, stopped: true };
      }
      accepted.push(checked.value);
      last = checked.value.order;
      knownIds.set(checked.value.id, checked.value.order);
      knownOrders.set(checked.value.order, checked.value.id);
    }
    await this.store(accepted);
    return { stored: accepted.length, stopped: false };
  }

  private async store(levels: readonly LevelDefinition[]): Promise<void> {
    if (levels.length > 0) await this.deps.levels.append(levels);
  }

  /** Builds and validates one downloaded level; `Left` says why it was rejected. */
  private check(
    data: unknown,
    gameId: GameId,
    last: number,
    knownIds: ReadonlyMap<string, number>,
    knownOrders: ReadonlyMap<number, string>,
  ): Either<string, LevelDefinition> {
    let level: LevelDefinition;
    try {
      level = LevelBuilder.fromData(data);
    } catch (error) {
      return Either.left(String(error));
    }
    if (level.gameId !== gameId)
      return Either.left(`level ${level.id} belongs to ${level.gameId}`);
    const existingOrder = knownIds.get(level.id);
    if (existingOrder !== undefined)
      return Either.left(
        `level ${level.id} conflicts with stored id at order ${existingOrder}`,
      );
    if (level.order <= last) {
      const existingId = knownOrders.get(level.order);
      if (existingId !== undefined)
        return Either.left(
          `level ${level.id} conflicts with stored level ${existingId} at order ${level.order}`,
        );
      return Either.left(`level ${level.id} is out of order (${level.order})`);
    }
    const validator = this.deps.validators.get(gameId);
    if (validator === undefined)
      return Either.left(`no validator for ${gameId}`);
    const validation = validator.validate(level);
    if (!validation.valid)
      return Either.left(
        validation.errors
          .map(({ field, message }) => `${field}: ${message}`)
          .join('; '),
      );
    return Either.right(level);
  }
}
