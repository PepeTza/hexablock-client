import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { PlayerProgress } from '@domain/progress/player-progress';
import { DEFAULT_MERGE_BOARD_RADIUS } from '@domain/variants/hexa-merge/merge-game';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_LEVELS } from '@frameworks/sort-levels';
import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';

import { FakeAppActivity } from '../fakes/fake-app-activity';
import { AppTestAPI } from './app-test-api';

/** The key under which the content refresh caches the Hexa Merge board radius. */
const CACHED_RADIUS_KEY = 'board-config:hexa-merge';

/** A value no board radius or score can hold: the row of a corrupt phone. */
const NOT_A_NUMBER = 'nine';

/** A hexagon of radius `r` has `3·r·(r + 1) + 1` cells. */
const cellsOf = (radius: number): number => 3 * radius * (radius + 1) + 1;

/**
 * Testing API: what happens while a game is on screen (CU-06, RN-07) and how
 * it starts. `given` records what the phone holds and what breaks; `when`
 * wires the app on the real SQLite database and starts the games through the
 * app's own wiring; `then` checks the games and what the app logged.
 */
export class AppGameSessionTestAPI extends AppTestAPI {
  private readonly appActivity = new FakeAppActivity();
  private readonly audioFailure = new Error('audio playback failed');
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

  givenTheAudioFailsOnEveryEffect(): this {
    this.audioPlayer.failPlayingEffectsWith(this.audioFailure);
    return this;
  }

  givenTheAppCannotWatchTheBackground(): this {
    this.appActivity.failSubscribingWith(new Error('no app state'));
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
  whenTheAppGoesToTheBackgroundAndBack(): this {
    this.wire({ appActivity: this.appActivity });
    const game = this.startLinesGame();
    this.theApp().services.watchBackground(game.controls);
    this.appActivity.goTo('background');
    this.appActivity.goTo('foreground');
    this.paused = game.controls.isPaused;
    return this;
  }

  /** Two Hexa Lines moves are played, each one telling the failing audio. */
  whenTwoLinesMovesArePlayed(): this {
    this.wire();
    const lines = this.startLinesGame();
    this.movesApplied = [
      this.playFirstValidMove(lines),
      this.playFirstValidMove(lines),
    ];
    return this;
  }

  /** Two chips are placed on a Hexa Sort level, resolving the first one in between. */
  whenTwoSortPlacementsArePlayed(): this {
    this.wire();
    const sort = this.startSortLevel(this.theFirst(SORT_LEVELS));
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
  whenAFitPieceIsPlacedAndRemoved(): this {
    this.wire();
    const fit = this.startFitLevel(this.theFirst(FIT_LEVELS));
    const placement = this.firstFitPlacement(fit);
    this.movesApplied = [
      fit.place(placement.pieceId, placement.coord),
      fit.remove(placement.pieceId),
    ];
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
    this.mergeCells = this.startMergeGame(this.radiusFound).view.board.length;
    return this;
  }

  thenTheGameIsPaused(): this {
    expect(this.paused).toBe(true);
    return this;
  }

  thenTheGameIsNotPaused(): this {
    expect(this.paused).toBe(false);
    return this;
  }

  thenBothMovesWereApplied(): this {
    expect(this.movesApplied).toEqual([true, true]);
    return this;
  }

  thenBothSortPlacementsWerePlaced(): this {
    expect(this.movesApplied).toEqual(['placed', 'placed']);
    return this;
  }

  thenTheFitPlacementAndRemovalWereApplied(): this {
    expect(this.movesApplied).toEqual([null, null]);
    return this;
  }

  /** The failed listener was reported with the type of the event it heard. */
  thenTheFailedListenerWasLoggedWithTheEventType(type: string): this {
    expect(this.logger.entries()).toContainEqual({
      level: 'error',
      message: 'Game listener failed',
      context: { type, error: String(this.audioFailure) },
    });
    return this;
  }

  thenTheHighScoreIsTheSavedOne(): this {
    expect(this.highScore).toBe(this.savedProgress?.highScore);
    return this;
  }

  thenThereIsNoHighScore(): this {
    expect(this.highScore).toBeUndefined();
    return this;
  }

  thenTheBoardIsTheCachedRadiusOne(): this {
    expect(this.radiusFound).toBe(this.cachedRadius);
    expect(this.mergeCells).toBe(cellsOf(this.cachedRadius));
    return this;
  }

  thenTheBoardIsTheDefaultOne(): this {
    expect(this.radiusFound).toBeUndefined();
    expect(this.mergeCells).toBe(cellsOf(DEFAULT_MERGE_BOARD_RADIUS));
    return this;
  }

  private playFirstValidMove(lines: LinesGamePresenter<HexCoord>): boolean {
    const { board, tray } = lines.view;
    const move = tray
      .flatMap((piece, slot) =>
        piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
      )
      .find(({ coord, slot }) => lines.preview(slot, coord).valid);
    if (move === undefined) throw new Error('Expected a valid move');
    return lines.place(move.slot, move.coord);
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
    const schema = new SqliteSchema(this.database);
    if (this.cacheTheRadius) {
      await new SqliteBoardConfigStore(schema).replace(
        'hexa-merge',
        this.cachedRadius,
      );
    }
    if (this.corruptRadius) {
      await schema.open();
      await this.database.run(
        'INSERT INTO settings (key, value) VALUES (?, ?)',
        [CACHED_RADIUS_KEY, NOT_A_NUMBER],
      );
    }
  }
}
