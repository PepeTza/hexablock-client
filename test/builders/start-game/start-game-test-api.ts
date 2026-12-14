import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ListenerErrorHandler } from '@domain/engine/events/domain-event';
import type { GameId } from '@domain/progress/player-progress';

import type { Either } from '@application/common/either';
import {
  type LoadFixedSeedInput,
  LoadFixedSeedUseCase,
} from '@application/use-cases/load-fixed-seed';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import {
  type StartGameOutput,
  StartGameUseCase,
} from '@application/use-cases/start-game';

import { ScriptedAsyncCommandService } from '../fakes/scripted-command-service';
import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { LevelDataMother } from '../level-builder/level-data-mother';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import {
  RecordingVariantFactory,
  type VariantUsage,
} from './recording-variant-factory';

/** The variants of the app, with what each one uses. */
const VARIANTS: Readonly<Record<GameId, VariantUsage>> = {
  'hexa-lines': { usesSeed: true, usesLevels: false },
  'hexa-merge': { usesSeed: true, usesLevels: false },
  'hexa-fit': { usesSeed: false, usesLevels: true },
  'hexa-sort': { usesSeed: true, usesLevels: true },
};

const LEVEL_PREFIX: Readonly<Record<string, string>> = {
  'hexa-fit': 'fit',
  'hexa-sort': 'sort',
};

const DRAWN_SEED = 9999;

/** What the recording factory accepts at start: a board radius. */
interface StartOptions {
  readonly boardRadius: number;
}

interface FixedSeed {
  readonly value: number;
  readonly levelId?: string;
}

/**
 * Testing API: starting a game (CU-01, CU-02). `given` records the variant's
 * levels, the ones completed or left unfinished, the seed settings, the seed
 * the generator draws, the start options and the listener error handler;
 * `when` wires the fakes and runs the variant's `StartGameUseCase` for the
 * variant or one of its levels; `then` checks the game it started and what
 * its factory received, or that it refused.
 */
export class StartGameTestAPI {
  private levelOrders = new Map<GameId, readonly number[]>();
  private outsideTheList: { gameId: GameId; order: number } | null = null;
  private completedLevels: { gameId: GameId; levelId: string }[] = [];
  private unfinishedLevels: { gameId: GameId; levelId: string }[] = [];
  private fixedSeeds: FixedSeed[] = [];
  private randomSeedConfig = false;
  private readingTheSeedsFails = false;
  private playedGameId: GameId = '';
  private drawnSeed = DRAWN_SEED;
  private startOptions: StartOptions | undefined;
  private listenerErrorHandler: ListenerErrorHandler | undefined;
  private factory: RecordingVariantFactory<StartOptions> | undefined;
  private outcome: Either<Error, StartGameOutput> | undefined;

  givenTheLevelsOf(gameId: GameId, count: number): this {
    this.levelOrders.set(
      gameId,
      Array.from({ length: count }, (_, index) => count - index),
    );
    return this;
  }

  givenTheLevelsAtOrders(gameId: GameId, ...orders: number[]): this {
    this.levelOrders.set(gameId, orders);
    return this;
  }

  givenALevelMissingFromTheListOf(gameId: GameId, order: number): this {
    this.outsideTheList = { gameId, order };
    return this;
  }

  givenTheLevelWasCompleted(gameId: GameId, levelId: string): this {
    this.completedLevels.push({ gameId, levelId });
    return this;
  }

  givenTheLevelWasLeftUnfinished(gameId: GameId, levelId: string): this {
    this.unfinishedLevels.push({ gameId, levelId });
    return this;
  }

  givenTheVariantHasAFixedSeed(value: number): this {
    this.fixedSeeds.push({ value });
    return this;
  }

  givenTheLevelHasAFixedSeed(levelId: string, value: number): this {
    this.fixedSeeds.push({ value, levelId });
    return this;
  }

  givenTheSeedConfigIsRandom(): this {
    this.randomSeedConfig = true;
    return this;
  }

  givenReadingTheSeedConfigFails(): this {
    this.readingTheSeedsFails = true;
    return this;
  }

  givenTheGeneratorDrawsTheSeed(seed: number): this {
    this.drawnSeed = seed;
    return this;
  }

  givenTheStartOptionsNameABoardRadiusOf(boardRadius: number): this {
    this.startOptions = { boardRadius };
    return this;
  }

  givenAListenerErrorHandler(): this {
    this.listenerErrorHandler = () => undefined;
    return this;
  }

  async whenTheVariantStarts(gameId: GameId): Promise<this> {
    return this.start(gameId, undefined);
  }

  async whenTheLevelStarts(gameId: GameId, levelId: string): Promise<this> {
    return this.start(gameId, levelId);
  }

  thenItStartsWithTheSeed(seed: number): this {
    expect(this.started().seed).toBe(seed);
    expect(this.started().engine.seed).toBe(seed);
    expect(this.gamesStarted().map((start) => start.seed)).toEqual([seed]);
    return this;
  }

  thenItStartsWithoutASeed(): this {
    return this.expectSeed(null);
  }

  thenItStartsWithoutALevel(): this {
    expect(this.started().levelId).toBeNull();
    expect(this.gamesStarted().map((start) => start.level)).toEqual([
      undefined,
    ]);
    return this;
  }

  thenItStartsTheLevel(levelId: string): this {
    expect(this.started().levelId).toBe(levelId);
    expect(this.gamesStarted()).toHaveLength(1);
    expect(this.gamesStarted()[0]?.level).toMatchObject({ id: levelId });
    return this;
  }

  thenTheFactoryGetsTheLevelDefinition(levelId: string): this {
    expect(this.gamesStarted().map((start) => start.level)).toMatchObject([
      {
        id: levelId,
        gameId: this.playedGameId,
        spec: { example: [{ value: levelId }] },
      },
    ]);
    return this;
  }

  thenTheFactoryGetsTheStartOptions(boardRadius: number): this {
    expect(this.gamesStarted().map((start) => start.options)).toEqual([
      { boardRadius },
    ]);
    return this;
  }

  thenTheFactoryGetsTheListenerErrorHandler(): this {
    expect(this.listenerErrorHandler).toBeDefined();
    expect(this.gamesStarted().map((start) => start.onListenerError)).toEqual([
      this.listenerErrorHandler,
    ]);
    return this;
  }

  thenItIsRefused(): this {
    expect(this.outcome?.isLeft()).toBe(true);
    expect(this.outcome?.value).toBeInstanceOf(RangeError);
    return this;
  }

  thenNoGameIsStarted(): this {
    expect(this.gamesStarted()).toEqual([]);
    return this;
  }

  private expectSeed(seed: number | null): this {
    expect(this.started().seed).toBe(seed);
    expect(this.gamesStarted().map((start) => start.seed)).toEqual([seed]);
    return this;
  }

  private async start(
    gameId: GameId,
    levelId: string | undefined,
  ): Promise<this> {
    this.playedGameId = gameId;
    const usage = VARIANTS[gameId];
    if (usage === undefined) {
      throw new Error(`StartGameTestAPI: unknown variant ${gameId}`);
    }
    this.factory = new RecordingVariantFactory<StartOptions>(gameId, usage);
    this.outcome = await new StartGameUseCase({
      factory: this.factory,
      levels: this.levels(),
      progress: this.progress(),
      fixedSeed: this.fixedSeed(gameId),
      seedGenerator: { generate: () => this.drawnSeed },
      onListenerError: this.listenerErrorHandler,
    }).execute({ levelId, options: this.startOptions });
    return this;
  }

  /** Levels are stored from the last to the first, so the order must be sorted. */
  private levels(): InMemoryLevelRepository<LevelDefinition> {
    const levels = new InMemoryLevelRepository<LevelDefinition>();
    for (const [gameId, orders] of this.levelOrders) {
      for (const order of orders) {
        levels.add(StartGameTestAPI.levelOf(gameId, order));
      }
    }
    if (this.outsideTheList !== null) {
      const { gameId, order } = this.outsideTheList;
      levels.addOutsideTheList(StartGameTestAPI.levelOf(gameId, order));
    }
    return levels;
  }

  private progress(): InMemoryProgressRepository {
    const progress = new InMemoryProgressRepository();
    for (const { gameId, levelId } of this.completedLevels) {
      progress.holding(
        PlayerProgressMother.withACompletedLevel({ gameId, levelId }),
      );
    }
    for (const { gameId, levelId } of this.unfinishedLevels) {
      progress.holding(
        PlayerProgressMother.withTheLevels(
          [{ id: levelId, completed: false, bestScore: 40, stars: 0 }],
          { gameId },
        ),
      );
    }
    return progress;
  }

  private seedConfigs(gameId: GameId): InMemorySeedConfigRepository {
    const configs = new InMemorySeedConfigRepository();
    if (this.randomSeedConfig) configs.set({ mode: 'random' }, gameId);
    for (const { value, levelId } of this.fixedSeeds) {
      configs.set({ mode: 'fixed', value }, gameId, levelId);
    }
    return configs;
  }

  /** The lookup the use case gets: the real one, or one whose aspect already turned a failure into a `Left`. */
  private fixedSeed(
    gameId: GameId,
  ): AsyncCommandService<LoadFixedSeedInput, number | undefined> {
    if (this.readingTheSeedsFails) {
      return new ScriptedAsyncCommandService({
        kind: 'fails',
        error: new Error('the database cannot be read'),
      });
    }
    return new LoadFixedSeedUseCase(this.seedConfigs(gameId));
  }

  private gamesStarted() {
    return this.factory?.gamesStarted() ?? [];
  }

  private started(): StartGameOutput {
    if (this.outcome === undefined || this.outcome.isLeft()) {
      throw new Error('StartGameTestAPI: no game was started');
    }
    return this.outcome.value;
  }

  /** The whole level, spec included, the same for the same variant and order. */
  private static levelOf(gameId: GameId, order: number): LevelDefinition {
    const id = StartGameTestAPI.levelId(gameId, order);
    return LevelBuilder.fromData(
      LevelDataMother.aLevelData({
        id,
        gameId,
        order,
        spec: { example: [{ value: id }] },
      }),
    );
  }

  private static levelId(gameId: GameId, order: number): string {
    return `${LEVEL_PREFIX[gameId] ?? gameId}-${String(order).padStart(2, '0')}`;
  }
}
