import type { SortGamePresenter } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { SORT_FACTORY, SORT_LEVELS } from '@frameworks/sort-levels';

import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { SeedVariantMother } from '../seed-settings/seed-variant-mother';
import { AppTestAPI } from './app-test-api';

/** The levels of the variant that fixes a seed per level. */
type SeededLevel = 'first' | 'second';

const LEVEL_IDS: Readonly<Record<SeededLevel, string>> = {
  first: 'level-01',
  second: 'level-02',
};

/**
 * Testing API: the seed a game starts with (CU-01 step 4, RN-05, D-15).
 * `given` records the seeds the admin fixed and whether reading them fails;
 * `when` wires the app on that configuration and loads the seed the way the
 * screens do, or starts the first Hexa Sort level; `then` checks the seed.
 */
export class AppSeedsTestAPI extends AppTestAPI {
  private readonly fixed: { seed: number; level: SeededLevel }[] = [];
  private readingFails = false;
  private seed: number | undefined;
  private sortGame: SortGamePresenter<HexCoord> | undefined;

  /** The admin fixed `seed` for a level of the variant that has one seed per level. */
  givenTheAdminFixedTheSeed(seed: number, level: SeededLevel): this {
    this.fixed.push({ seed, level });
    return this;
  }

  givenReadingTheSeedsFails(): this {
    this.readingFails = true;
    return this;
  }

  /** The screen of a variant with one seed per level loads the seed of `level`. */
  async whenTheSeedOfALevelIsLoaded(level: SeededLevel): Promise<this> {
    const variant = SeedVariantMother.aVariantWithASeedPerLevel();
    const { wiring } = this.wire({
      seedConfigs: this.seedConfigs(variant.gameId, (each) => LEVEL_IDS[each]),
    });
    this.seed = await wiring.loadFixedSeed(variant, LEVEL_IDS[level]);
    return this;
  }

  /** What the Sort screen does before starting its first level. */
  async whenTheFirstSortLevelStarts(): Promise<this> {
    const first = this.theFirstSortLevel();
    const { wiring } = this.wire({
      seedConfigs: this.seedConfigs(SORT_FACTORY.gameId, () => first.id),
    });
    const level = await wiring.loadLevel(SORT_FACTORY.gameId, first.id);
    this.seed = await wiring.loadFixedSeed(SORT_FACTORY, first.id);
    if (level === undefined) throw new Error('The first level was not found');
    this.sortGame = this.startSortLevel(level, this.seed);
    return this;
  }

  thenTheSeedIs(seed: number): this {
    expect(this.seed).toBe(seed);
    return this;
  }

  thenNoSeedIsFixed(): this {
    expect(this.seed).toBeUndefined();
    return this;
  }

  /** The session plays that seed (RN-05, D-15) and the level's goals, not the menu demo's. */
  thenTheGameStartedWithThatSeedAndTheGoalsOfItsLevel(): this {
    const game = this.theSortGame();
    expect(this.seed).toBeDefined();
    expect(game.view.seed).toBe(this.seed);
    expect(game.view.goalTarget).toBe(this.firstLevelGoals());
    return this;
  }

  /** The game started all the same, with a seed of its own. */
  thenTheGameStartedWithASeedOfItsOwn(): this {
    const game = this.theSortGame();
    expect(game.view.seed).not.toBeNull();
    expect(game.view.goalTarget).toBe(this.firstLevelGoals());
    return this;
  }

  private seedConfigs(
    gameId: GameId,
    levelIdOf: (level: SeededLevel) => string,
  ): InMemorySeedConfigRepository {
    const configs = new InMemorySeedConfigRepository();
    for (const { seed, level } of this.fixed) {
      configs.set({ mode: 'fixed', value: seed }, gameId, levelIdOf(level));
    }
    if (this.readingFails) {
      configs.failReadingWith(new Error('the database cannot be read'));
    }
    return configs;
  }

  private theFirstSortLevel(): LevelDefinition {
    const [first] = SORT_LEVELS;
    if (first === undefined) throw new Error('No bundled Sort level');
    return first;
  }

  private firstLevelGoals(): number {
    return SORT_FACTORY.readLevel(this.theFirstSortLevel()).goalTarget;
  }

  private theSortGame(): SortGamePresenter<HexCoord> {
    if (this.sortGame === undefined) {
      throw new Error(
        `${this.constructor.name}: call whenTheFirstSortLevelStarts first`,
      );
    }
    return this.sortGame;
  }
}
