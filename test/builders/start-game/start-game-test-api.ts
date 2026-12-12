import { VariantFactoryRegistry } from '@domain/engine/game/variant-factory';
import type { GameId } from '@domain/progress/player-progress';

import type { Either } from '@application/common/either';
import {
  type StartGameOutput,
  StartGameUseCase,
} from '@application/use-cases/start-game';

import { InMemoryLevelRepository } from '../fakes/in-memory-level-repository';
import { InMemoryProgressRepository } from '../fakes/in-memory-progress-repository';
import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { PlayerProgressMother } from '../player-progress/player-progress-mother';
import {
  RecordingVariantFactory,
  type VariantUsage,
} from './recording-variant-factory';

/** The variants the registry knows, with what each one uses. */
const VARIANTS: Readonly<Record<GameId, VariantUsage>> = {
  'hexa-lines': { usesSeed: true, usesLevels: false },
  'hexa-fit': { usesSeed: false, usesLevels: true },
  'hexa-sort': { usesSeed: true, usesLevels: true },
};

const LEVEL_PREFIX: Readonly<Record<string, string>> = {
  'hexa-fit': 'fit',
  'hexa-sort': 'sort',
};

const DRAWN_SEED = 9999;

interface FixedSeed {
  readonly value: number;
  readonly levelId?: string;
}

/**
 * Testing API: starting a game (CU-01, CU-02). `given` records which variant
 * has no factory, the variant's levels, the ones completed or left unfinished,
 * the seed settings and the seed the generator draws; `when` wires the fakes
 * and runs `StartGameUseCase` for a variant or one of its levels; `then`
 * checks the game it started, or that it refused.
 */
export class StartGameTestAPI {
  private unregistered = new Set<GameId>();
  private levelCounts = new Map<GameId, number>();
  private outsideTheList: { gameId: GameId; order: number } | null = null;
  private completedLevels: { gameId: GameId; levelId: string }[] = [];
  private unfinishedLevels: { gameId: GameId; levelId: string }[] = [];
  private fixedSeeds: FixedSeed[] = [];
  private randomSeedConfig = false;
  private drawnSeed = DRAWN_SEED;
  private factories = new Map<GameId, RecordingVariantFactory>();
  private playedGameId: GameId = '';
  private outcome: Either<Error, StartGameOutput> | undefined;

  givenNoFactoryIsRegisteredFor(gameId: GameId): this {
    this.unregistered.add(gameId);
    return this;
  }

  givenTheLevelsOf(gameId: GameId, count: number): this {
    this.levelCounts.set(gameId, count);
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

  givenTheGeneratorDrawsTheSeed(seed: number): this {
    this.drawnSeed = seed;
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
    return this.thenItStartsWithTheSeedValue(null);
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

  thenItIsRefused(): this {
    expect(this.outcome?.isLeft()).toBe(true);
    expect(this.outcome?.value).toBeInstanceOf(RangeError);
    return this;
  }

  thenNoGameIsStarted(): this {
    const started = [...this.factories.values()].flatMap((factory) =>
      factory.gamesStarted(),
    );
    expect(started).toEqual([]);
    return this;
  }

  private thenItStartsWithTheSeedValue(seed: number | null): this {
    expect(this.started().seed).toBe(seed);
    expect(this.gamesStarted().map((start) => start.seed)).toEqual([seed]);
    return this;
  }

  private async start(
    gameId: GameId,
    levelId: string | undefined,
  ): Promise<this> {
    this.playedGameId = gameId;
    const registry = new VariantFactoryRegistry();
    this.factories = new Map();
    for (const [variant, usage] of Object.entries(VARIANTS)) {
      if (this.unregistered.has(variant)) continue;
      const factory = new RecordingVariantFactory(variant, usage);
      this.factories.set(variant, factory);
      registry.register(variant, factory);
    }
    this.outcome = await new StartGameUseCase({
      factories: registry,
      levels: this.levels(),
      progress: this.progress(),
      seedConfigs: this.seedConfigs(gameId),
      seedGenerator: { generate: () => this.drawnSeed },
    }).execute({ gameId, levelId });
    return this;
  }

  /** Levels are stored from the last to the first, so the order must be sorted. */
  private levels(): InMemoryLevelRepository {
    const levels = new InMemoryLevelRepository();
    for (const [gameId, count] of this.levelCounts) {
      for (let order = count; order >= 1; order--) {
        levels.add({
          id: StartGameTestAPI.levelId(gameId, order),
          gameId,
          order,
        });
      }
    }
    if (this.outsideTheList !== null) {
      const { gameId, order } = this.outsideTheList;
      levels.addOutsideTheList({
        id: StartGameTestAPI.levelId(gameId, order),
        gameId,
        order,
      });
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

  private gamesStarted() {
    return this.factories.get(this.playedGameId)?.gamesStarted() ?? [];
  }

  private started(): StartGameOutput {
    if (this.outcome === undefined || this.outcome.isLeft()) {
      throw new Error('StartGameTestAPI: no game was started');
    }
    return this.outcome.value;
  }

  private static levelId(gameId: GameId, order: number): string {
    return `${LEVEL_PREFIX[gameId] ?? gameId}-${String(order).padStart(2, '0')}`;
  }
}
