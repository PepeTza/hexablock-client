import type { LevelDefinition } from '@domain/content/level-definition';
import type { VariantSeedUsage } from '@domain/content/seed-config';
import type {
  EventListener,
  ListenerErrorHandler,
} from '@domain/engine/events/domain-event';
import type {
  IGameSession,
  IVariantFactory,
} from '@domain/engine/game/variant-factory';
import type { GameId } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import type { ILevelRepository } from '../ports/level-repository';
import type { IProgressRepository } from '../ports/progress-repository';
import type { ISeedGenerator } from '../ports/seed-config-repository';
import type { LoadFixedSeedInput } from './load-fixed-seed';
import type { AsyncCommandService } from './use-case';

/**
 * Command required to start a new game of the variant the use case was built
 * for (CU-01). `TOptions` is what that variant accepts at start (for example
 * Hexa Merge's board radius).
 */
export interface StartGameInput<TOptions = undefined> {
  readonly levelId?: string;
  readonly options?: TOptions;
  readonly listeners?: readonly EventListener[];
}

/** Running session and resolved configuration returned to the UI (CU-01). */
export interface StartGameOutput<TSession extends IGameSession = IGameSession> {
  readonly gameId: GameId;
  readonly levelId: string | null;
  /** The whole level the game started, spec included; `null` without levels. */
  readonly level: LevelDefinition | null;
  readonly seed: number | null;
  readonly engine: TSession;
}

/** The variant's factory and the ports injected into `StartGameUseCase` (DIP). */
export interface StartGameDeps<
  TSession extends IGameSession = IGameSession,
  TOptions = undefined,
> {
  readonly factory: IVariantFactory<TSession, TOptions>;
  readonly levels: ILevelRepository<LevelDefinition>;
  readonly progress: IProgressRepository;
  /**
   * The seed the admin fixed (RN-05, D-15), as the aspects wrap it: a failing
   * lookup is a `Left` its own aspect logs, and never blocks the game.
   */
  readonly fixedSeed: AsyncCommandService<
    LoadFixedSeedInput,
    number | undefined
  >;
  readonly seedGenerator: ISeedGenerator;
  /** Reported when a listener of the new game throws (RN-03). */
  readonly onListenerError?: ListenerErrorHandler;
}

/**
 * Generic use case CU-01 (Start game), one instance per variant: it takes
 * the variant's Abstract Factory, validates level existence and unlock
 * status when the variant has levels (RN-19, RN-25), resolves the seed
 * (RN-05) and starts the engine with zero conditionals per variant (OCP).
 * The factory receives the whole level definition, spec included, the start
 * options and the listener error handler, and gives back its own typed
 * session.
 */
export class StartGameUseCase<
  TSession extends IGameSession = IGameSession,
  TOptions = undefined,
> implements AsyncCommandService<
  StartGameInput<TOptions>,
  StartGameOutput<TSession>
> {
  constructor(private readonly deps: StartGameDeps<TSession, TOptions>) {}

  async execute(
    input: StartGameInput<TOptions>,
  ): Promise<Either<Error, StartGameOutput<TSession>>> {
    const { factory, onListenerError } = this.deps;
    const { gameId } = factory;

    let level: LevelDefinition | undefined;
    if (factory.usesLevels) {
      const levelOutcome = await this.loadUnlockedLevel(gameId, input.levelId);
      if (levelOutcome.isLeft()) {
        return Either.left(levelOutcome.value);
      }
      level = levelOutcome.value;
    }

    const seed = factory.usesSeed
      ? await this.resolveSeed(factory, level?.id)
      : null;
    const engine = factory.createEngine({
      seed,
      level,
      options: input.options,
      listeners: input.listeners,
      onListenerError,
    });
    return Either.right({
      gameId,
      levelId: level?.id ?? null,
      level: level ?? null,
      seed,
      engine,
    });
  }

  private async loadUnlockedLevel(
    gameId: GameId,
    levelId: string | undefined,
  ): Promise<Either<Error, LevelDefinition>> {
    if (levelId === undefined) {
      return Either.left(
        new RangeError(`Variant ${gameId} requires a levelId`),
      );
    }
    const level = await this.deps.levels.findById(gameId, levelId);
    if (level === null) {
      return Either.left(
        new RangeError(`Level ${levelId} was not found for ${gameId}`),
      );
    }
    const ordered = [...(await this.deps.levels.findByGame(gameId))].sort(
      (a, b) => a.order - b.order,
    );
    const position = ordered.findIndex((item) => item.id === level.id);
    if (position === -1) {
      // Without its place in the list the unlock check cannot run, so the
      // level is treated as missing rather than as unlocked (CU-01 A2).
      return Either.left(
        new RangeError(`Level ${levelId} was not found for ${gameId}`),
      );
    }
    if (position > 0) {
      const previous = ordered[position - 1];
      if (previous !== undefined) {
        const progress = await this.deps.progress.findByGame(gameId);
        const isUnlocked = progress?.levels[previous.id]?.completed === true;
        if (!isUnlocked) {
          return Either.left(new RangeError(`Level ${level.id} is locked`));
        }
      }
    }
    return Either.right(level);
  }

  private async resolveSeed(
    variant: VariantSeedUsage,
    levelId: string | undefined,
  ): Promise<number> {
    const lookup = await this.deps.fixedSeed.execute({ variant, levelId });
    const fixed = lookup.fold(
      () => undefined,
      (seed) => seed,
    );
    return fixed ?? this.deps.seedGenerator.generate();
  }
}
