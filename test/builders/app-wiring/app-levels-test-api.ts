import type { SortGamePresenter } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { LevelSelectionEntry } from '@application/use-cases/load-levels';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { AppServiceDependencies } from '@frameworks/composition-root';
import { FIT_FACTORY, FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_FACTORY, SORT_LEVELS } from '@frameworks/sort-levels';

import {
  ScriptedLevelCatalogApi,
  ListValidator,
} from '../content-refresh/content-servers';
import {
  type BundledOrder,
  FitLevelMother,
} from '../fit-game/fit-level-mother';
import {
  type LevelData,
  LevelDataMother,
} from '../level-builder/level-data-mother';
import { A_SORT_SPEC, SortLevelMother } from '../sort-game/sort-level-mother';
import { AppTestAPI } from './app-test-api';
import {
  THE_TEST_VARIANT,
  type WiredApp,
  WiredAppMother,
} from './wired-app-mother';

/** The variants whose levels the app lists: two of its own, and a test variant. */
export type LevelGame = 'sort' | 'fit' | 'quest';

/** A level the server publishes, with the order it takes and whether its spec is valid. */
export type PublishedLevel =
  | {
      readonly game: 'sort' | 'quest';
      readonly order: number;
      readonly valid: boolean;
    }
  | {
      readonly game: 'fit';
      readonly order: BundledOrder;
      readonly valid: boolean;
    };

/** What the fifth variant is registered with. */
type QuestVariant = 'with-a-validator' | 'without-a-validator';

/**
 * The star thresholds of the Hexa Fit levels the server publishes: a Fit score
 * lies between 100 and 1000, so these always give two stars, where the
 * bundled thresholds of the same order give three to a quick player.
 */
export const DOWNLOADED_STARS = { twoStars: 1, threeStars: 1001 };

/** Two cells that touch nothing: a figure no piece can cover. */
const A_DISCONNECTED_FIGURE = [
  { q: 0, r: 0 },
  { q: 3, r: 0 },
];

/**
 * Testing API: the levels the app lists, finds and starts (CU-01, CU-08,
 * CU-15, RN-38). `given` records what the server publishes, how the fifth
 * variant is registered and whether the bundled levels can be read; `when`
 * wires the app, opens it (the content refresh runs) and lists, finds or
 * starts levels the way the screens do; `then` checks the lists, the levels
 * found and the game that started.
 */
export class AppLevelsTestAPI extends AppTestAPI {
  private readonly published: PublishedLevel[] = [];
  private questVariant: QuestVariant | undefined;
  private bundledLevelsFail = false;
  private listed:
    { game: LevelGame; levels: readonly LevelSelectionEntry[] } | undefined;
  private found: readonly boolean[] | undefined;
  private sortGame: SortGamePresenter<HexCoord> | undefined;

  /** The server published a Hexa Sort level after the bundled ones. */
  givenTheServerPublishesASortLevelAfterTheBundledOnes(): this {
    return this.givenTheServerPublishes({
      game: 'sort',
      order: SORT_LEVELS.length + this.published.length + 1,
      valid: true,
    });
  }

  /** The server published a Hexa Sort level whose spec has no goals. */
  givenTheServerPublishesASortLevelWithNoGoals(): this {
    return this.givenTheServerPublishes({
      game: 'sort',
      order: SORT_LEVELS.length + this.published.length + 1,
      valid: false,
    });
  }

  /** The server published a Hexa Sort level for the second order, which a bundled one holds. */
  givenTheServerPublishesASortLevelForTheSecondOrder(): this {
    return this.givenTheServerPublishes({
      game: 'sort',
      order: 2,
      valid: true,
    });
  }

  givenTheServerPublishesAFitLevel(order: BundledOrder, valid = true): this {
    return this.givenTheServerPublishes({ game: 'fit', order, valid });
  }

  /** A fifth variant is registered with one bundled level and, or not, a validator. */
  givenTheFifthVariantIsRegistered(variant: QuestVariant): this {
    this.questVariant = variant;
    return this;
  }

  givenTheServerPublishesALevelOfTheFifthVariant(order: number): this {
    return this.givenTheServerPublishes({ game: 'quest', order, valid: true });
  }

  givenTheBundledLevelsCannotBeRead(): this {
    this.bundledLevelsFail = true;
    return this;
  }

  async whenTheLevelsAreLoaded(game: LevelGame): Promise<this> {
    const { services } = this.theAppIfWired() ?? this.wireTheApp();
    const load = services.loadLevels;
    if (load === undefined) throw new Error('The app has no level list');
    const result = await load.execute({ gameId: gameIdOf(game) });
    this.listed = {
      game,
      levels: result.fold(
        (error) => {
          throw error;
        },
        (selection) => selection.levels,
      ),
    };
    return this;
  }

  /** The app opens and waits until its content refresh stored levels and said so. */
  async whenTheAppOpensAndStoresLevels(): Promise<this> {
    this.wireTheApp();
    await this.openingTheApp();
    return this;
  }

  /** The app opens and waits until its content refresh ran, which stores nothing and says nothing. */
  async whenTheAppOpensAndStoresNothing(): Promise<this> {
    this.wireTheApp();
    await this.openingTheAppWithoutARefreshEvent();
    return this;
  }

  /** The screen looks every level the server published up by its id. */
  async whenThePublishedLevelsAreLookedUp(): Promise<this> {
    this.found = await this.startThePublishedLevels();
    return this;
  }

  /** The screen looks the first level of `game` up. */
  async whenTheFirstLevelIsLookedUp(game: LevelGame): Promise<this> {
    const [first] = bundledLevelsOf(game);
    if (first === undefined) throw new Error(`No bundled ${game} level`);
    return this.lookUp(game, first.id);
  }

  async whenAnUnknownLevelIsLookedUp(game: LevelGame): Promise<this> {
    return this.lookUp(game, 'a-level-nobody-published');
  }

  /** What the Sort screen does to start the level the server published. */
  async whenTheDownloadedSortLevelIsStarted(): Promise<this> {
    const [level] = this.definitionsPublished();
    if (level === undefined) throw new Error('The server published no level');
    await this.completeTheLevelsBefore(SORT_FACTORY.gameId, level);
    this.sortGame = await this.startSortLevel(level);
    return this;
  }

  /** Only the first level starts unlocked on a new phone (RN-19, RN-25). */
  thenOnlyTheFirstLevelIsUnlocked(): this {
    expect(
      this.theListed().levels.map(({ order, locked }) => ({ order, locked })),
    ).toEqual(
      this.theListed().levels.map(({ order }) => ({
        order,
        locked: order > 1,
      })),
    );
    expect(this.theListed().levels.map(({ locked }) => locked)).toContain(true);
    return this;
  }

  /**
   * Each order keeps its original level: the bundled one stays when a
   * downloaded level conflicts with its order or id; valid new orders are
   * added in ascending order (RN-37).
   */
  thenEachOrderKeepsItsOriginalLevel(): this {
    const { game, levels } = this.theListed();
    const byOrder = new Map<number, string>(
      bundledLevelsOf(game).map(({ order, id }) => [order, id]),
    );
    const seenIds = new Set<string>(byOrder.values());
    for (const { order, id } of this.publishedDefinitions(game)) {
      if (!byOrder.has(order) && !seenIds.has(id)) {
        byOrder.set(order, id);
        seenIds.add(id);
      }
    }
    expect(levels.map(({ order, id }) => [order, id])).toEqual(
      [...byOrder.entries()].sort(([a], [b]) => a - b),
    );
    return this;
  }

  thenNoLevelIsListed(): this {
    expect(this.theListed().levels).toEqual([]);
    return this;
  }

  thenTheLevelStartedWithTheGoalsOfItsSpec(): this {
    expect(this.theSortGame().view.goalTarget).toBe(A_SORT_SPEC.goals);
    return this;
  }

  /** Only the valid level the server published is found; the other is neither stored nor offered. */
  thenOnlyTheValidLevelIsFound(): this {
    const expected = this.published.map(({ valid }) => valid);
    expect(this.theFound()).toEqual(expected);
    return this;
  }

  thenNoLevelIsFound(): this {
    expect(this.theFound().every((started) => !started)).toBe(true);
    expect(this.theFound()).not.toHaveLength(0);
    return this;
  }

  /** Never stored unchecked (D-16, CU-15 A2): the refresh said why it refused them. */
  thenTheLevelsWereRefusedForLackingAValidator(): this {
    const reasons = this.logger
      .warnings()
      .map(({ context }) => context?.reason);
    expect(reasons).toContain(`no validator for ${THE_TEST_VARIANT}`);
    return this;
  }

  /** The app is wired with what `given` recorded. */
  protected wireTheApp(): WiredApp {
    return this.wire(this.levelDependencies());
  }

  protected levelDependencies(): AppServiceDependencies {
    const sent = this.published.map((level) => publishedData(level));
    return {
      ...(sent.length > 0
        ? { levelApi: new ScriptedLevelCatalogApi(sent, true) }
        : {}),
      ...(this.bundledLevelsFail
        ? {
            levels: {
              findByGame: () => Promise.reject(new Error('unreadable')),
            },
          }
        : {}),
      ...(this.questVariant === undefined
        ? {}
        : {
            variants: () => [
              WiredAppMother.aLevelBasedVariant(
                THE_TEST_VARIANT,
                this.questVariant === 'with-a-validator'
                  ? {
                      bundledLevels: bundledLevelsOf('quest'),
                      levelValidator: new ListValidator([]),
                    }
                  : {},
              ),
            ],
          }),
    };
  }

  /** Whether each level the server published starts, in the order it published them. */
  protected async startThePublishedLevels(): Promise<readonly boolean[]> {
    if (this.theAppIfWired() === undefined) this.wireTheApp();
    const started: boolean[] = [];
    for (const level of this.definitionsPublished()) {
      // A locked level refuses to start: the player completed the ones before.
      await this.completeTheLevelsBefore(level.gameId, level);
      started.push(await this.starts(level.gameId, level.id));
    }
    return started;
  }

  /** The first level the server published, as the server sent it. */
  protected publishedLevel(): LevelDefinition | undefined {
    return this.definitionsPublished()[0];
  }

  protected theListed(): {
    game: LevelGame;
    levels: readonly LevelSelectionEntry[];
  } {
    if (this.listed === undefined) {
      throw new Error(
        `${this.constructor.name}: call whenTheLevelsAreLoaded first`,
      );
    }
    return this.listed;
  }

  private givenTheServerPublishes(level: PublishedLevel): this {
    this.published.push(level);
    return this;
  }

  private async lookUp(game: LevelGame, levelId: string): Promise<this> {
    if (this.theAppIfWired() === undefined) this.wireTheApp();
    this.found = [await this.starts(gameIdOf(game), levelId)];
    return this;
  }

  /** Whether the app starts the level: it exists and is unlocked (CU-01). */
  private async starts(gameId: string, levelId: string): Promise<boolean> {
    const started =
      gameId === SORT_FACTORY.gameId
        ? await this.tryToStartSortLevel(levelId)
        : await this.tryToStartFitLevel(levelId);
    return started.isRight();
  }

  /** The levels the server published, as the app reads them. */
  private definitionsPublished(): readonly LevelDefinition[] {
    return this.published.map((level) =>
      LevelBuilder.fromData(publishedData(level)),
    );
  }

  /** The valid levels the server published for `game`. */
  private publishedDefinitions(game: LevelGame): readonly LevelDefinition[] {
    return this.definitionsPublished().filter(
      (_level, index) =>
        this.published[index]?.game === game && this.published[index]?.valid,
    );
  }

  private theFound(): readonly boolean[] {
    if (this.found === undefined) {
      throw new Error(`${this.constructor.name}: call a look-up when first`);
    }
    return this.found;
  }

  private theSortGame(): SortGamePresenter<HexCoord> {
    if (this.sortGame === undefined) {
      throw new Error(
        `${this.constructor.name}: call whenTheDownloadedSortLevelIsStarted first`,
      );
    }
    return this.sortGame;
  }
}

function gameIdOf(game: LevelGame): string {
  switch (game) {
    case 'sort':
      return SORT_FACTORY.gameId;
    case 'fit':
      return FIT_FACTORY.gameId;
    case 'quest':
      return THE_TEST_VARIANT;
  }
}

/** The levels bundled with the app for `game`; the fifth variant has one. */
function bundledLevelsOf(game: LevelGame): readonly LevelDefinition[] {
  switch (game) {
    case 'sort':
      return SORT_LEVELS;
    case 'fit':
      return FIT_LEVELS;
    case 'quest':
      return [LevelBuilder.fromData(questLevel(1))];
  }
}

function questLevel(order: number): LevelData {
  return LevelDataMother.aLevelData({
    id: `quest-${order}`,
    gameId: THE_TEST_VARIANT,
    order,
  });
}

/** The level as the server sends it. */
function publishedData(level: PublishedLevel): LevelData {
  switch (level.game) {
    case 'sort':
      return SortLevelMother.aLevelPublishedAt(
        level.order,
        level.valid ? {} : { spec: { goals: 0 } },
      );
    case 'fit':
      return FitLevelMother.theBundledLevel(level.order, {
        id: `fit-server-${String(level.order).padStart(2, '0')}`,
        ...(level.valid
          ? { starThresholds: DOWNLOADED_STARS }
          : {
              figure: A_DISCONNECTED_FIGURE,
              pieces: ['p1-01', 'p1-01'],
            }),
      });
    case 'quest':
      return questLevel(level.order);
  }
}
