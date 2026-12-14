import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { FIT_FACTORY } from '@frameworks/fit-levels';

import {
  A_SECOND_FIT_SPEC,
  type BundledOrder,
  FitLevelMother,
} from '../fit-game/fit-level-mother';
import { AppLevelsTestAPI, DOWNLOADED_STARS } from './app-levels-test-api';
import type { WiredApp } from './wired-app-mother';

/** How a level shows in the selection. */
export interface LevelRow {
  readonly order: number;
  readonly locked: boolean;
  readonly completed: boolean;
}

const BUNDLED_ORDERS: readonly BundledOrder[] = [1, 2, 3];

/**
 * Testing API: the progress the player makes through Hexa Fit levels on the
 * real SQLite progress (CU-07, CU-08, RN-19). `given` records that the app
 * bundles only three Fit levels, or what the server publishes; `when` plays
 * a level the way its screen does (places the pieces of its solution and
 * finishes) and reads the selection again; `then` checks the finish and the
 * selection.
 */
export class AppLevelProgressTestAPI extends AppLevelsTestAPI {
  private onlyFirst = false;
  private threeLevelsBundled = false;
  private fitGame: FitGamePresenter<HexCoord> | undefined;
  private lastFinish: FinishGameOutput | undefined;
  private lastFinishedOrder: number | undefined;

  /** The app bundles only the first Hexa Fit level. */
  givenOnlyTheFirstFitLevelIsBundled(): this {
    this.onlyFirst = true;
    return this;
  }

  /** The app bundles only the first three Hexa Fit levels. */
  givenTheAppBundlesThreeFitLevels(): this {
    this.threeLevelsBundled = true;
    return this;
  }

  /** The player finishes the bundled Fit level of `order`. */
  async whenTheFitLevelIsFinished(order: BundledOrder): Promise<this> {
    if (this.theAppIfWired() === undefined) this.wireTheApp();
    await this.playAndFinish(theBundledFitLevel(order));
    this.lastFinishedOrder = order;
    return this;
  }

  /** The Fit screen starts the level the server published. */
  async whenTheDownloadedFitLevelIsStarted(): Promise<this> {
    const level = this.theDownloadedLevel();
    await this.completeTheLevelsBefore(FIT_FACTORY.gameId, level);
    this.fitGame = await this.startFitLevel(level);
    return this;
  }

  /** The player finishes the Fit level the server published. */
  async whenTheDownloadedFitLevelIsFinished(): Promise<this> {
    await this.playAndFinish(this.theDownloadedLevel());
    return this;
  }

  /** The selection lists exactly `rows`, in order. */
  thenTheSelectionShows(...rows: readonly LevelRow[]): this {
    expect(
      this.theListed().levels.map(({ order, locked, completed }) => ({
        order,
        locked,
        completed,
      })),
    ).toEqual(rows);
    return this;
  }

  /** The finish unlocked the bundled level of `order`. */
  thenTheFinishUnlockedTheLevelOfOrder(order: BundledOrder): this {
    expect(this.theFinish().unlockedLevelId).toBe(theBundledFitLevel(order).id);
    return this;
  }

  /** The selection shows the stars the finish reported (RN-19). */
  thenTheSelectionKeepsTheStarsOfTheFinish(): this {
    const stars = this.theFinish().stars;
    const row = this.theListed().levels.find(
      ({ order }) => order === this.lastFinishedOrder,
    );
    expect(stars).toBeGreaterThanOrEqual(1);
    expect(row?.stars).toBe(stars);
    return this;
  }

  /** The board holds the cells of the figure the downloaded spec describes. */
  thenTheBoardHoldsTheCellsOfTheDownloadedFigure(): this {
    expect(this.theFitGame().view.board).toHaveLength(
      A_SECOND_FIT_SPEC.figure.length,
    );
    return this;
  }

  /** The downloaded thresholds, not the bundled ones, decide the stars (RN-19). */
  thenTheFinishRewardsTheStarsOfTheDownloadedThresholds(): this {
    const { score, stars } = this.theFinish();
    expect(score).toBeGreaterThanOrEqual(DOWNLOADED_STARS.twoStars);
    expect(score).toBeLessThan(DOWNLOADED_STARS.threeStars);
    expect(stars).toBe(2);
    // The bundled thresholds of that order would give this same score three stars.
    expect(score).toBeGreaterThanOrEqual(
      A_SECOND_FIT_SPEC.starThresholds.threeStars,
    );
    return this;
  }

  protected override wireTheApp(): WiredApp {
    if (this.onlyFirst) {
      return this.wireWithFitLevels(
        [theBundledFitLevel(1)],
        this.levelDependencies(),
      );
    }
    if (!this.threeLevelsBundled) return super.wireTheApp();
    return this.wireWithFitLevels(
      BUNDLED_ORDERS.map(theBundledFitLevel),
      this.levelDependencies(),
    );
  }

  private theDownloadedLevel(): LevelDefinition {
    const level = this.publishedLevel();
    if (level === undefined) throw new Error('The server published no level');
    return level;
  }

  /** Places the pieces of the level's solution, finishes, and lists the levels again. */
  private async playAndFinish(level: LevelDefinition): Promise<void> {
    await this.completeTheLevelsBefore(FIT_FACTORY.gameId, level);
    const game = await this.startFitLevel(level);
    this.fitGame = game;
    // Both solutions put the first piece on the origin and the second beside it.
    for (const [piece, cell] of [
      [0, HexCoord.ORIGIN],
      [1, new HexCoord(1, 0)],
    ] as const) {
      if (game.place(piece, cell).kind === 'rejected') {
        throw new Error('The game refused a piece of the solution');
      }
      game.resolutionDone();
    }
    this.lastFinish = await this.resultOf(game);
    await this.whenTheLevelsAreLoaded('fit');
  }

  private theFinish(): FinishGameOutput {
    if (this.lastFinish === undefined) {
      throw new Error(`${this.constructor.name}: call a finishing when first`);
    }
    return this.lastFinish;
  }

  private theFitGame(): FitGamePresenter<HexCoord> {
    if (this.fitGame === undefined) {
      throw new Error(`${this.constructor.name}: call a starting when first`);
    }
    return this.fitGame;
  }
}

/** The bundled Fit level of `order`, as the app reads it. */
function theBundledFitLevel(order: BundledOrder): LevelDefinition {
  return LevelBuilder.fromData(FitLevelMother.theBundledLevel(order));
}
