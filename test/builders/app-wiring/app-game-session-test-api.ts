import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { LevelDefinition } from '@domain/content/level-definition';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { PlayerProgress } from '@domain/progress/player-progress';
import { DEFAULT_MERGE_BOARD_RADIUS } from '@domain/variants/hexa-merge/merge-game';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_LEVELS } from '@frameworks/sort-levels';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type {
  IGameSession,
  IVariantFactory,
} from '@domain/engine/game/variant-factory';
import type { StartGameService } from '@frameworks/composition-root';

import { FakeAppActivity } from '../fakes/fake-app-activity';
import { AppTestAPI } from './app-test-api';

/**
 * The key under which the content refresh caches the Hexa Merge board radius.
 * Both radius rows are written raw under this one key: the cached-radius
 * test proves it is the key the store reads, so a key change fails that test.
 */
const CACHED_RADIUS_KEY = 'board-config:hexa-merge';

/** A value no board radius or score can hold: the row of a corrupt phone. */
const NOT_A_NUMBER = 'nine';

/** How many cells the domain gives a hexagonal board of `radius`. */
const cellsOf = (radius: number): number =>
  BoardShape.ofRadius(new HexGeometry(), radius).size;

/**
 * Testing API: what happens while a game is on screen (CU-06, RN-07) and how
 * it starts. `given` records what the phone holds and what breaks; `when`
 * wires the app on the real SQLite database and starts the games through the
 * app's own wiring; `then` checks the games and what the app logged.
 */
export class AppGameSessionTestAPI extends AppTestAPI {
  private listenerFails = false;
  private backgroundFails = false;
  private readonly listenerFailure = new Error('a game listener failed');
  private readonly cachedRadius = DEFAULT_MERGE_BOARD_RADIUS + 1;
  private corruptHighScore = false;
  private cacheTheRadius = false;
  private corruptRadius = false;
  private savedProgress: PlayerProgress | undefined;
  private paused: boolean | undefined;
  private highScore: number | undefined;
  private radiusFound: number | undefined;
  private mergeCells = 0;
  private movesApplied: readonly unknown[] = [];

  /** A listener of every game the app starts throws on every event. */
  givenAGameListenerFailsOnEveryEvent(): this {
    this.listenerFails = true;
    return this;
  }

  givenTheAppCannotWatchTheBackground(): this {
    this.backgroundFails = true;
    return this;
  }

  givenProgressSavedBefore(progress: PlayerProgress): this {
    this.savedProgress = progress;
    return this;
  }

  givenTheSavedHighScoreIsCorrupt(): this {
    this.corruptHighScore = true;
    return this;
  }

  /** The content refresh cached a Hexa Merge board of a radius that is not the default. */
  givenAMergeRadiusIsCached(): this {
    this.cacheTheRadius = true;
    return this;
  }

  givenTheCachedMergeRadiusIsCorrupt(): this {
    this.corruptRadius = true;
    return this;
  }

  /** The player puts the app in the background and brings it back during a Hexa Lines game. */
  async whenTheAppGoesToTheBackgroundAndBack(): Promise<this> {
    const appActivity = new FakeAppActivity();
    if (this.backgroundFails) {
      appActivity.failSubscribingWith(new Error('no app state'));
    }
    this.wire({ appActivity });
    const game = await this.startLinesGame();
    this.theApp().services.watchBackground(game.controls);
    appActivity.goTo('background');
    appActivity.goTo('foreground');
    this.paused = game.controls.isPaused;
    return this;
  }

  /** Two Hexa Lines moves are played, each one telling the game's listeners. */
  async whenTwoLinesMovesArePlayed(): Promise<this> {
    this.wire();
    const lines = await this.startLinesGame();
    this.movesApplied = [
      this.placeTheFirstMove(lines),
      this.placeTheFirstMove(lines),
    ];
    return this;
  }

  /** Two chips are placed on a Hexa Sort level, resolving the first one in between. */
  async whenTwoSortPlacementsArePlayed(): Promise<this> {
    this.wire();
    const sort = await this.startSortLevel(this.theFirst(SORT_LEVELS));
    const free = sort.view.board.find((cell) => cell.chips === null);
    if (free === undefined) throw new Error('Expected an empty Sort cell');
    const first = sort.place(free.coord);
    sort.resolutionDone();
    const next = sort.view.board.find(
      (cell) => cell.chips === null && !cell.coord.equals(free.coord),
    );
    if (next === undefined) throw new Error('Expected a second empty cell');
    this.movesApplied = [first.kind, sort.place(next.coord).kind];
    return this;
  }

  /** A Hexa Fit piece is placed and taken back. */
  async whenAFitPieceIsPlacedAndRemoved(): Promise<this> {
    this.wire();
    const fit = await this.startFitLevel(this.theFirst(FIT_LEVELS));
    const placement = this.firstFitPlacement(fit);
    const placed = fit.place(placement.pieceId, placement.coord);
    fit.resolutionDone();
    this.movesApplied = [placed.kind, fit.remove(placement.pieceId).kind];
    return this;
  }

  /** The app asks for the saved high score of Hexa Lines. */
  async whenTheHighScoreIsLoaded(): Promise<this> {
    this.wire();
    await this.saveBefore();
    if (this.corruptHighScore) await this.storeACorruptHighScore();
    this.highScore = await this.theApp().services.loadHighScore('hexa-lines');
    return this;
  }

  /** A Hexa Merge game starts on the radius the app loads for it. */
  async whenAMergeGameStarts(): Promise<this> {
    await this.prepareTheCachedRadius();
    this.wire();
    this.radiusFound = await this.theApp().wiring.loadBoardRadius('hexa-merge');
    this.mergeCells = (
      await this.startMergeGame(this.radiusFound)
    ).view.board.length;
    return this;
  }

  thenTheGameIsPaused(): this {
    this.theApp();
    expect(this.paused).toBe(true);
    return this;
  }

  thenTheGameIsNotPaused(): this {
    this.theApp();
    expect(this.paused).toBe(false);
    return this;
  }

  thenBothMovesWereApplied(): this {
    this.theApp();
    expect(this.movesApplied).toEqual([true, true]);
    return this;
  }

  thenBothSortPlacementsWerePlaced(): this {
    this.theApp();
    expect(this.movesApplied).toEqual(['placed', 'placed']);
    return this;
  }

  thenTheFitPlacementAndRemovalWereApplied(): this {
    this.theApp();
    expect(this.movesApplied).toEqual(['applied', 'applied']);
    return this;
  }

  /** The failed listener was reported with the type of the event it heard. */
  thenTheFailedListenerWasLoggedWithTheEventType(type: string): this {
    this.theApp();
    expect(this.logger.entries()).toContainEqual({
      level: 'error',
      message: 'Game listener failed',
      context: { type, error: String(this.listenerFailure) },
    });
    return this;
  }

  thenTheHighScoreIsTheSavedOne(): this {
    this.theApp();
    expect(this.highScore).toBe(this.savedProgress?.highScore);
    return this;
  }

  thenThereIsNoHighScore(): this {
    this.theApp();
    expect(this.highScore).toBeUndefined();
    return this;
  }

  thenTheBoardHasTheCachedRadius(): this {
    this.theApp();
    expect(this.radiusFound).toBe(this.cachedRadius);
    expect(this.mergeCells).toBe(cellsOf(this.cachedRadius));
    return this;
  }

  thenTheBoardIsTheDefaultOne(): this {
    this.theApp();
    expect(this.radiusFound).toBeUndefined();
    expect(this.mergeCells).toBe(cellsOf(DEFAULT_MERGE_BOARD_RADIUS));
    return this;
  }

  /**
   * The app's CU-01 service, wrapped so each game it starts gets a listener
   * that throws, when the given said so.
   */
  protected override startServiceFor<
    TSession extends IGameSession,
    TOptions = undefined,
  >(
    factory: IVariantFactory<TSession, TOptions>,
  ): StartGameService<TSession, TOptions> {
    const start = super.startServiceFor(factory);
    if (!this.listenerFails) return start;
    return {
      execute: async (command) =>
        (await start.execute(command)).map((started) => {
          started.engine.subscribe(() => {
            throw this.listenerFailure;
          });
          return started;
        }),
    };
  }

  private placeTheFirstMove(lines: LinesGamePresenter<HexCoord>): boolean {
    if (!this.placeFirstFittingLinesPiece(lines)) {
      throw new Error('Expected a valid move');
    }
    return true;
  }

  private firstFitPlacement(fit: FitGamePresenter<HexCoord>): {
    pieceId: number;
    coord: HexCoord;
  } {
    const placement = fit.view.tray
      .flatMap((piece) =>
        fit.view.board.map(({ coord }) => ({ pieceId: piece.id, coord })),
      )
      .find(({ pieceId, coord }) => fit.preview(pieceId, coord).valid);
    if (placement === undefined) throw new Error('Expected a valid placement');
    return placement;
  }

  private theFirst(levels: readonly LevelDefinition[]): LevelDefinition {
    const [first] = levels;
    if (first === undefined) throw new Error('No bundled level');
    return first;
  }

  private async saveBefore(): Promise<void> {
    if (this.savedProgress === undefined) return;
    await new SqliteProgressRepository(new SqliteSchema(this.database)).save(
      this.savedProgress,
    );
  }

  private async storeACorruptHighScore(): Promise<void> {
    await new SqliteSchema(this.database).open();
    await this.database.run(
      'INSERT INTO progress (game_id, high_score) VALUES (?, ?)',
      ['hexa-lines', NOT_A_NUMBER],
    );
  }

  private async prepareTheCachedRadius(): Promise<void> {
    if (this.cacheTheRadius) {
      await this.writeTheRadiusRow(String(this.cachedRadius));
    }
    if (this.corruptRadius) await this.writeTheRadiusRow(NOT_A_NUMBER);
  }

  private async writeTheRadiusRow(value: string): Promise<void> {
    await new SqliteSchema(this.database).open();
    await this.database.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
      CACHED_RADIUS_KEY,
      value,
    ]);
  }
}
