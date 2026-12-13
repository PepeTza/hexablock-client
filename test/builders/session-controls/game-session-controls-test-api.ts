import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import {
  type PauseGameInput,
  type PauseGameOutput,
  PauseGameUseCase,
} from '@application/use-cases/pause-game';
import type { CommandService } from '@application/use-cases/use-case';
import { type FinishReason, quitReason } from '@domain/progress/progress-model';

import { RecordingFinishGame } from '../fakes/recording-finish-game';
import { ScriptedCommandService } from '../fakes/scripted-command-service';
import {
  cell,
  GameSessionMother,
  type NumberGame,
} from '../game-session/game-session-mother';

/** Where the game's one move stands when the test starts. */
type MoveState = 'none' | 'resolved' | 'resolving';

/** The value every move places: one point under the face value scoring. */
const MOVE_VALUE = 1;

/**
 * Testing API: the pause menu's actions, shared by every game presenter
 * (`GameSessionControls`, CU-06, D-22). `given` records the board (the
 * neutral number game, or one cell that a single move wins), whether a move
 * was played or is still resolving, and whether the game is paused; `when`
 * starts that game from `GameSessionMother`, wires the controls to a
 * `RecordingFinishGame` fake that ends the game as quit, and acts; `then`
 * checks the games finished and what the menu was told.
 */
export class GameSessionControlsTestAPI {
  private radius = 1;
  private move: MoveState = 'none';
  private paused = false;
  private pauseFails = false;
  private readonly finishGame = new RecordingFinishGame();
  private quitting: Either<Error, FinishGameOutput> | null | undefined;
  private told: readonly boolean[] | undefined;

  /** A board of one cell, so the first move wins the game. */
  givenAOneCellGame(): this {
    this.radius = 0;
    return this;
  }

  givenAMoveWasPlayed(): this {
    this.move = 'resolved';
    return this;
  }

  /** The winning move is still resolving on screen (D-29). */
  givenTheLastMoveIsStillResolving(): this {
    this.move = 'resolving';
    return this;
  }

  givenTheGameIsPaused(): this {
    this.paused = true;
    return this;
  }

  /** The pause command fails unexpectedly (already logged by its aspect). */
  givenThePauseCommandFailsUnexpectedly(): this {
    this.pauseFails = true;
    return this;
  }

  /** The player pauses from the menu. */
  whenThePlayerPauses(): this {
    this.started().controls.pause();
    return this;
  }

  async whenThePlayerQuits(): Promise<this> {
    const { controls } = this.started();
    this.quitting = await controls.quit();
    return this;
  }

  /** Paused from outside the menu, as going to the background does, then resumed. */
  whenTheGamePausesAndResumes(): this {
    const { session, controls } = this.started();
    const told: boolean[] = [];
    controls.onPauseChange(() => told.push(controls.isPaused));
    session.pause();
    controls.resume();
    this.told = told;
    return this;
  }

  whenTheLastMoveResolves(): this {
    const { session, controls } = this.started();
    const told: boolean[] = [];
    controls.onPauseChange(() => told.push(controls.isFinished));
    session.applyMove({ cell: cell(0, 0), value: MOVE_VALUE });
    session.resolutionDone();
    this.told = told;
    return this;
  }

  /** The game ended once, as `reason`, with the score of the move played. */
  thenTheGameEndsAs(reason: FinishReason): this {
    expect(this.finishGame.finished).toEqual([
      expect.objectContaining({
        reason,
        score: MOVE_VALUE,
        moveCount: 1,
      }),
    ]);
    return this;
  }

  thenTheQuitSucceeds(): this {
    expect(this.quitting?.isRight()).toBe(true);
    return this;
  }

  /** Nothing ended and quitting answered nothing. */
  thenNothingHappens(): this {
    expect(this.quitting).toBeNull();
    expect(this.finishGame.finished).toEqual([]);
    return this;
  }

  thenTheGameIsPlaying(): this {
    expect(this.started().session.status).toBe('playing');
    return this;
  }

  /** What the menu read each time it was told, in order. */
  thenTheMenuWasTold(...values: boolean[]): this {
    expect(this.told).toEqual(values);
    return this;
  }

  private pauseCommand(): CommandService<PauseGameInput, PauseGameOutput> {
    return this.pauseFails
      ? new ScriptedCommandService({
          kind: 'fails',
          error: new Error('unexpected'),
        })
      : new PauseGameUseCase();
  }

  private current:
    | {
        readonly session: NumberGame;
        readonly controls: GameSessionControls;
      }
    | undefined;

  private started(): {
    readonly session: NumberGame;
    readonly controls: GameSessionControls;
  } {
    this.current ??= this.start();
    return this.current;
  }

  private start(): {
    readonly session: NumberGame;
    readonly controls: GameSessionControls;
  } {
    const session = GameSessionMother.aNumberGame({ radius: this.radius });
    const controls = new GameSessionControls(
      session,
      'number-game',
      this.pauseCommand(),
      () =>
        this.finishGame.execute({
          gameId: 'number-game',
          levelId: null,
          reason: quitReason(session),
          score: session.state.score,
          moveCount: session.state.moveCount,
          durationMs: 0,
          seed: session.seed,
        }),
    );
    if (this.move !== 'none') {
      session.applyMove({ cell: cell(0, 0), value: MOVE_VALUE });
      if (this.move === 'resolved') session.resolutionDone();
    }
    if (this.paused) controls.pause();
    return { session, controls };
  }
}
