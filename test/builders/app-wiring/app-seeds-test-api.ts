import type { SortGamePresenter } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { SORT_FACTORY, SORT_LEVELS } from '@frameworks/sort-levels';

import { NOW } from '../auth-session/auth-session-mother';
import { InMemorySeedConfigRepository } from '../fakes/in-memory-seed-config-repository';
import { AppTestAPI } from './app-test-api';

type SeededLevel = 'first' | 'second';

/**
 * Testing API: the seed a game starts with (CU-01 step 4, RN-05, D-15).
 * `given` records the seeds the admin fixed and whether reading them fails;
 * `when` wires the app on that configuration and loads the seed the way the
 * screens do, or starts the first Hexa Sort level; `then` checks the seed.
 */
export class AppSeedsTestAPI extends AppTestAPI {
  private readonly fixed: { seed: number; level: SeededLevel }[] = [];
  private readingFails = false;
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

  /** The Sort screen starts the level `level`, whose seed is fixed per level. */
  async whenTheSeedOfALevelIsLoaded(level: SeededLevel): Promise<this> {
    const target = this.sortLevel(level);
    this.wire({
      seedConfigs: this.seedConfigs(
        SORT_FACTORY.gameId,
        (each) => this.sortLevel(each).id,
      ),
    });
    await this.completeTheLevelsBefore(SORT_FACTORY.gameId, target);
    this.sortGame = await this.startSortLevel(target);
    return this;
  }

  /** What the Sort screen does before starting its first level. */
  async whenTheFirstSortLevelStarts(): Promise<this> {
    const first = this.theFirstSortLevel();
    this.wire({
      seedConfigs: this.seedConfigs(SORT_FACTORY.gameId, () => first.id),
    });
    this.sortGame = await this.startSortLevel(first);
    return this;
  }

  thenTheSeedIs(seed: number): this {
    expect(this.theSortGame().view.seed).toBe(seed);
    return this;
  }

  /** No seed is fixed: the game drew its own, from the clock. */
  thenNoSeedIsFixed(): this {
    expect(this.theSortGame().view.seed).toBe(NOW >>> 0);
    return this;
  }

  /** The session plays that seed (RN-05, D-15) and the level's goals, not the menu demo's. */
  thenTheGameStartedWithThatSeedAndTheGoalsOfItsLevel(): this {
    const game = this.theSortGame();
    expect(game.view.seed).toBe(this.fixed[0]?.seed);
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

  private sortLevel(level: SeededLevel): LevelDefinition {
    const found = SORT_LEVELS[level === 'first' ? 0 : 1];
    if (found === undefined) throw new Error('No bundled Sort level');
    return found;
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
