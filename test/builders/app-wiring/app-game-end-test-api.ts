import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';
import { SORT_LEVELS } from '@frameworks/sort-levels';

import { AppTestAPI } from './app-test-api';

/** The most slides a Hexa Merge game takes to score its first merge. */
const MOST_SLIDES_TO_SCORE = 60;

/** The pieces a Hexa Lines game places before the player pauses and quits. */
const SLOTS_PLACED_BEFORE_QUITTING = [0, 1];

/** What a quit game still answers once it is over. */
type QuitGame = () => unknown;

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
  private finishAfterQuit: QuitGame | undefined;
  private progressBefore: PlayerProgress | null = null;

  /** A Hexa Lines game is played until no piece fits, and its end is asked for twice. */
  async whenTheSameLinesGameFinishesTwice(): Promise<this> {
    this.wire();
    const game = this.startLinesGame();
    this.playLinesUntilNoPieceFits(game);
    const first = game.finishIfOver();
    const duplicate = game.finishIfOver();
    const result = await first;
    await duplicate;
    this.finishedWell = result?.isRight();
    return this;
  }

  /** A few Hexa Lines pieces are placed, then the player pauses and quits. */
  async whenALinesGameIsQuitFromPause(): Promise<this> {
    this.wire();
    const game = this.startLinesGame();
    for (const slot of SLOTS_PLACED_BEFORE_QUITTING) {
      const anchor = game.view.board.find(
        ({ coord }) => game.preview(slot, coord).valid,
      )?.coord;
      if (anchor === undefined) throw new Error('No place for the piece');
      if (!game.place(slot, anchor)) throw new Error('The piece was refused');
    }
    this.scoreBeforeQuitting = game.view.score;
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    this.finishAfterQuit = () => game.finishIfOver();
    return this;
  }

  /** A Hexa Merge game slides round the six directions until a merge scores, then the player quits. */
  async whenAMergeGameIsQuitFromPause(): Promise<this> {
    this.wire();
    const game = this.startMergeGame();
    const directions = Object.values(HexDirection);
    for (
      let turn = 0;
      game.view.score === 0 && turn < MOST_SLIDES_TO_SCORE;
      turn += 1
    ) {
      const direction = directions[turn % directions.length];
      if (direction !== undefined) game.slide(direction);
    }
    this.scoreBeforeQuitting = game.view.score;
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    this.finishAfterQuit = () => game.finishIfOver();
    return this;
  }

  /** The player starts the first Hexa Sort level, pauses and quits. */
  async whenASortLevelIsQuitFromPause(): Promise<this> {
    this.wire();
    this.progressBefore = await this.savedProgressOf('hexa-sort');
    const [first] = SORT_LEVELS;
    if (first === undefined) throw new Error('No bundled Sort level');
    const game = this.startSortLevel(first);
    game.controls.pause();
    this.quitWell = (await game.controls.quit())?.isRight();
    return this;
  }

  thenTheGameFinishedWithAResult(): this {
    expect(this.finishedWell).toBe(true);
    return this;
  }

  /** The app logged the end once, with the variant and the reason only. */
  thenTheEndWasLoggedOnce(): this {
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
    expect(this.scoreBeforeQuitting).toBeGreaterThan(0);
    expect(this.quitWell).toBe(true);
    expect((await this.savedProgressOf(gameId))?.highScore).toBe(
      this.scoreBeforeQuitting,
    );
    expect(this.finishAfterQuit?.()).toBeNull();
    return this;
  }

  /** CU-07 A1: quitting a level neither completes nor unlocks one. */
  async thenTheSavedProgressIsTheSameAsBefore(gameId: GameId): Promise<this> {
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
