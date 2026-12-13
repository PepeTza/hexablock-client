import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';
import { SORT_LEVELS } from '@frameworks/sort-levels';

import { AppTestAPI } from './app-test-api';

/**
 * The most slides a Hexa Merge game takes to score its first merge: a bound
 * tied to `MERGE_SEED`, not a rule. A game that needs more fails the test
 * with a clear error, so a change of seed or rules is noticed, not hidden.
 */
const MOST_SLIDES_TO_SCORE = 60;

/** The pieces a Hexa Lines game places before the player pauses and quits. */
const PIECES_PLACED_BEFORE_QUITTING = 2;

/**
 * Testing API: how a game ends in the app (CU-06, CU-07). `when` plays a
 * game on the real SQLite database through the app's own end of game, until
 * it is over or the player quits from the pause menu; `then` checks what the
 * app logged, saved and shows.
 */
export class AppGameEndTestAPI extends AppTestAPI {
  private finishedWell: boolean | undefined;
  private scoreBeforeQuitting = 0;
  private quitWell: boolean | undefined;
  /** What the screen was told after the player quit: nothing, it was a quit. */
  private toldAfterQuitting: FinishGameOutput[] = [];
  private progressBefore: PlayerProgress | null = null;

  /** A Hexa Lines game is played until no piece fits, and the screen listens twice. */
  async whenALinesGameEndsWithTwoListeners(): Promise<this> {
    this.wire();
    const game = await this.startLinesGame();
    const second = this.resultOf(game);
    this.playLinesUntilNoPieceFits(game);
    const result = await this.resultOf(game);
    await second;
    this.finishedWell = !result.saveFailed;
    return this;
  }

  /** A few Hexa Lines pieces are placed, then the player pauses and quits. */
  async whenALinesGameIsQuitFromPause(): Promise<this> {
    this.wire();
    const game = await this.startLinesGame();
    for (let placed = 0; placed < PIECES_PLACED_BEFORE_QUITTING; placed += 1) {
      if (!this.placeFirstFittingLinesPiece(game)) {
        throw new Error('No place for the piece');
      }
    }
    this.scoreBeforeQuitting = game.view.score;
    game.onFinished((result) => this.toldAfterQuitting.push(result));
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    return this;
  }

  /** A Hexa Merge game slides round the six directions until a merge scores, then the player quits. */
  async whenAMergeGameIsQuitFromPause(): Promise<this> {
    this.wire();
    const game = await this.startMergeGame();
    const directions = Object.values(HexDirection);
    for (let turn = 0; game.view.score === 0; turn += 1) {
      if (turn >= MOST_SLIDES_TO_SCORE) {
        throw new Error(
          `No merge scored in ${MOST_SLIDES_TO_SCORE} slides: raise the bound or change the seed`,
        );
      }
      const direction = directions[turn % directions.length];
      if (direction !== undefined) {
        game.slide(direction);
        game.resolutionDone();
      }
    }
    this.scoreBeforeQuitting = game.view.score;
    game.onFinished((result) => this.toldAfterQuitting.push(result));
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    return this;
  }

  /** The player starts the first Hexa Sort level, pauses and quits. */
  async whenASortLevelIsQuitFromPause(): Promise<this> {
    this.wire();
    this.progressBefore = await this.savedProgressOf('hexa-sort');
    const [first] = SORT_LEVELS;
    if (first === undefined) throw new Error('No bundled Sort level');
    const game = await this.startSortLevel(first);
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    return this;
  }

  thenTheGameFinishedWithAResult(): this {
    this.theApp();
    expect(this.finishedWell).toBe(true);
    return this;
  }

  /** The app logged the end once, with the variant and the reason only. */
  thenTheEndWasLoggedOnce(): this {
    this.theApp();
    const entries = this.logger
      .entries()
      .filter(({ message }) => message === 'FinishGame executed');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.context?.input).toEqual({
      gameId: 'hexa-lines',
      reason: 'defeat',
    });
    expect(entries[0]?.context?.output).toEqual({ saveFailed: false });
    return this;
  }

  /** CU-06 A5, CU-07: the score is saved as the record and no end-of-game result is shown. */
  async thenTheScoreIsSavedAsTheRecordWithoutAResult(
    gameId: GameId,
  ): Promise<this> {
    this.theApp();
    expect(this.scoreBeforeQuitting).toBeGreaterThan(0);
    expect(this.quitWell).toBe(true);
    expect((await this.savedProgressOf(gameId))?.highScore).toBe(
      this.scoreBeforeQuitting,
    );
    expect(this.toldAfterQuitting).toEqual([]);
    return this;
  }

  /** CU-07 A1: quitting a level neither completes nor unlocks one. */
  async thenTheSavedProgressIsTheSameAsBefore(gameId: GameId): Promise<this> {
    this.theApp();
    expect(this.quitWell).toBe(true);
    expect(await this.savedProgressOf(gameId)).toEqual(this.progressBefore);
    return this;
  }

  private savedProgressOf(gameId: GameId): Promise<PlayerProgress | null> {
    return new SqliteProgressRepository(
      new SqliteSchema(this.database),
    ).findByGame(gameId);
  }
}
