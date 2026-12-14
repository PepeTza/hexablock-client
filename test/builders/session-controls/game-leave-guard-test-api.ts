import { Either } from '@application/common/either';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import {
  type PauseGameInput,
  type PauseGameOutput,
  PauseGameUseCase,
} from '@application/use-cases/pause-game';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
import { FinishGameOnce } from '@adapters/presentation/game-session/finish-game-once';
import {
  GameLeaveGuard,
  type GameLeaveMode,
  type GameLeaveSnapshot,
  type PauseLayerStatus,
} from '@adapters/presentation/game-session/game-leave-guard';
import { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import { quitReason } from '@domain/progress/progress-model';

import { RecordingFinishGame } from '../fakes/recording-finish-game';
import { ScriptedCommandService } from '../fakes/scripted-command-service';
import {
  cell,
  GameSessionMother,
  type NumberGame,
} from '../game-session/game-session-mother';

export type LeaveAction =
  | { readonly type: 'GO_BACK' }
  | { readonly type: 'REPLACE'; readonly name: 'Variant' };

const BACK_ACTION: LeaveAction = { type: 'GO_BACK' };
const RESTART_ACTION: LeaveAction = { type: 'REPLACE', name: 'Variant' };

type MoveState = 'none' | 'resolved' | 'resolving';
type QuitFailure = 'save-failed' | 'left' | 'reject';

const MOVE_VALUE = 1;

/**
 * Testing API: `GameLeaveGuard` coupled to real `GameSessionControls`,
 * `FinishGameOnce`, `PauseGameUseCase`, and `GameSessionMother` (CU-06 A4).
 */
export class GameLeaveGuardTestAPI {
  private radius = 1;
  private move: MoveState = 'none';
  private paused = false;
  private finished = false;
  private pauseFails = false;
  private readonly finishGame = new RecordingFinishGame();
  private readonly commands: FinishGameCommand[] = [];
  private readonly queuedRejections: boolean[] = [];
  private pauseCount = 0;

  private current:
    | {
        readonly session: NumberGame;
        readonly controls: GameSessionControls;
        readonly guard: GameLeaveGuard<LeaveAction>;
      }
    | undefined;

  givenAOneCellGame(): this {
    this.radius = 0;
    return this;
  }

  givenAMoveWasPlayed(): this {
    this.move = 'resolved';
    return this;
  }

  givenTheLastMoveIsStillResolving(): this {
    this.move = 'resolving';
    return this;
  }

  givenTheGameIsPaused(): this {
    this.paused = true;
    return this;
  }

  givenTheGameIsFinished(): this {
    this.radius = 0;
    this.move = 'resolved';
    this.finished = true;
    return this;
  }

  givenThePauseCommandFailsUnexpectedly(): this {
    this.pauseFails = true;
    return this;
  }

  givenNextQuitsFail(...failures: QuitFailure[]): this {
    for (const failure of failures) {
      if (failure === 'reject') {
        this.queuedRejections.push(true);
      } else if (failure === 'left') {
        this.queuedRejections.push(false);
        this.finishGame.failNextWithLeft(new Error('storage locked'));
      } else {
        this.queuedRejections.push(false);
        this.finishGame.failNextSave();
      }
    }
    return this;
  }

  whenNavigatingBack(): this {
    const { guard } = this.started();
    this.sync();
    if (guard.stateFor(this.currentStatus()).isRemovalPrevented) {
      guard.requestLeave(BACK_ACTION);
    }
    return this;
  }

  whenRestarting(): this {
    const { guard } = this.started();
    this.sync();
    if (guard.stateFor(this.currentStatus()).isRemovalPrevented) {
      guard.requestLeave(RESTART_ACTION);
    }
    return this;
  }

  whenCancellingLeave(): this {
    this.started().guard.cancelLeave();
    this.sync();
    return this;
  }

  async whenConfirmingLeave(): Promise<this> {
    const { guard, controls } = this.started();
    await guard.confirmQuit(controls);
    this.sync();
    return this;
  }

  async whenQuittingFromPause(): Promise<this> {
    const { guard, controls } = this.started();
    await guard.confirmQuit(controls);
    this.sync();
    return this;
  }

  whenLeavingAnyway(): this {
    this.started().guard.leaveAnyway();
    this.sync();
    return this;
  }

  whenResumingFromPause(): this {
    const { guard, controls } = this.started();
    guard.resume(controls);
    this.sync();
    return this;
  }

  whenTheLastMoveResolves(): this {
    const { session } = this.started();
    session.resolutionDone();
    this.sync();
    return this;
  }

  async whenTheLastMoveResolvesRightBeforeConfirming(): Promise<this> {
    const { session, guard, controls } = this.started();
    session.resolutionDone();
    await guard.confirmQuit(controls);
    this.sync();
    return this;
  }

  thenThePromptModeIs(mode: GameLeaveMode): this {
    expect(this.snapshot().mode).toBe(mode);
    return this;
  }

  thenRemovalIsPrevented(): this {
    expect(this.snapshot().isRemovalPrevented).toBe(true);
    return this;
  }

  thenRemovalIsAllowed(): this {
    expect(this.snapshot().isRemovalPrevented).toBe(false);
    return this;
  }

  thenTheSessionStatusIs(expected: PauseLayerStatus): this {
    expect(this.currentStatus()).toBe(expected);
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.started().session.state.score).toBe(score);
    return this;
  }

  thenPauseWasCalledTimes(expected: number): this {
    expect(this.pauseCount).toBe(expected);
    return this;
  }

  thenNoQuitWasRecorded(): this {
    expect(this.finishGame.finished).toEqual([]);
    return this;
  }

  thenQuitWasRecorded(expectedCount = 1): this {
    expect(this.finishGame.finished).toHaveLength(expectedCount);
    expect(this.finishGame.finished.at(-1)?.reason).toBe('quit');
    return this;
  }

  thenTheRetryRequestedSaveOnly(): this {
    expect(this.commands.at(-1)?.retrySave).toBe(true);
    return this;
  }

  thenCancelIsAvailable(expected: boolean): this {
    expect(this.snapshot().canCancel).toBe(expected);
    return this;
  }

  thenSaveFailedIs(expected: boolean): this {
    expect(this.snapshot().saveFailed).toBe(expected);
    return this;
  }

  thenBackActionIsApproved(): this {
    const snap = this.snapshot();
    expect(snap.approved).toBe(true);
    expect(snap.quitting).toBe(false);
    expect(snap.pendingAction).toEqual(BACK_ACTION);
    return this;
  }

  thenRestartActionIsApproved(): this {
    const snap = this.snapshot();
    expect(snap.approved).toBe(true);
    expect(snap.quitting).toBe(false);
    expect(snap.pendingAction).toEqual(RESTART_ACTION);
    return this;
  }

  thenHomeNavigationIsApproved(): this {
    const snap = this.snapshot();
    expect(snap.approved).toBe(true);
    expect(snap.quitting).toBe(false);
    expect(snap.pendingAction).toBeNull();
    return this;
  }

  thenPendingActionIsBack(): this {
    expect(this.snapshot().pendingAction).toEqual(BACK_ACTION);
    return this;
  }

  thenNoPendingActionExists(): this {
    expect(this.snapshot().pendingAction).toBeNull();
    return this;
  }

  private snapshot(): GameLeaveSnapshot<LeaveAction> {
    return this.started().guard.snapshot();
  }

  private currentStatus(): PauseLayerStatus {
    const { controls } = this.started();
    if (controls.isFinished) return 'finished';
    return controls.isPaused ? 'paused' : 'playing';
  }

  private sync(): void {
    this.started().guard.syncStatus(this.currentStatus());
  }

  private pauseCommand(): CommandService<PauseGameInput, PauseGameOutput> {
    return this.pauseFails
      ? new ScriptedCommandService({
          kind: 'fails',
          error: new Error('unexpected'),
        })
      : new PauseGameUseCase();
  }

  private finishCommand(): AsyncCommandService<
    FinishGameCommand,
    FinishGameOutput
  > {
    return {
      execute: (
        command: FinishGameCommand,
      ): Promise<Either<Error, FinishGameOutput>> => {
        this.commands.push(command);
        const shouldReject = this.queuedRejections.shift() ?? false;
        if (shouldReject) {
          return Promise.reject(new Error('unexpected failure'));
        }
        return this.finishGame.execute(command);
      },
    };
  }

  private started(): {
    readonly session: NumberGame;
    readonly controls: GameSessionControls;
    readonly guard: GameLeaveGuard<LeaveAction>;
  } {
    this.current ??= this.start();
    return this.current;
  }

  private start(): {
    readonly session: NumberGame;
    readonly controls: GameSessionControls;
    readonly guard: GameLeaveGuard<LeaveAction>;
  } {
    const session = GameSessionMother.aNumberGame({ radius: this.radius });
    const finishOnce = new FinishGameOnce(this.finishCommand());
    const controls = new GameSessionControls(
      session,
      'number-game',
      this.pauseCommand(),
      () =>
        finishOnce.execute({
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
      if (this.move === 'resolved' || this.finished) {
        session.resolutionDone();
      }
    }
    if (this.paused) {
      controls.pause();
    }

    // Track pause events emitted after initial setup so tests observe guard calls only.
    session.subscribe((event) => {
      if (event.type === 'GamePaused') {
        this.pauseCount += 1;
      }
    });

    const initialStatus: PauseLayerStatus = controls.isFinished
      ? 'finished'
      : controls.isPaused
        ? 'paused'
        : 'playing';
    const guard = new GameLeaveGuard<LeaveAction>(initialStatus);
    return { session, controls, guard };
  }
}
