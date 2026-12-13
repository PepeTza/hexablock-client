import type { Either } from '@application/common/either';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type {
  ApplyMoveInput,
  ApplyMoveOutput,
} from '@application/use-cases/apply-move';
import type {
  PauseGameInput,
  PauseGameOutput,
} from '@application/use-cases/pause-game';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
import type {
  MoveRejectionReason,
  MoveResult,
} from '@domain/engine/game/session-states';
import type { GameEngine } from '@domain/engine/game/game-engine';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import {
  cascadeFrames,
  type SortCell,
} from '@domain/variants/hexa-sort/cascade-frames';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import type { SortEvent } from '@domain/variants/hexa-sort/resolve-cascade';
import {
  summarizeSortGame,
  summarizeSortQuit,
  type PlaceStackMove,
  type SortGameState,
  type SortRejectionReason,
} from '@domain/variants/hexa-sort/sort-game';

import type { Messages } from '../i18n/messages';
import { LanguageTexts, type ITextSource } from '../i18n/text-source';

import {
  FinishGameOnce,
  unsavedFinishOutput,
} from '../game-session/finish-game-once';
import { GameSessionControls } from '../game-session/game-session-controls';

/**
 * Why a placement did not happen: the session's or the rules' reason, or an
 * `unexpected` failure of the move command, which left the game as it was.
 */
export type SortMoveRejectionReason =
  MoveRejectionReason<SortRejectionReason> | 'unexpected';

export type SortGameSession<TCoord extends ICoord> = GameEngine<
  ColorStack,
  TCoord,
  PlaceStackMove<TCoord>,
  SortGameState,
  SortEvent<TCoord>,
  SortRejectionReason
>;

/** One cell as the screen draws it: its chips bottom to top, or `null`. */
export interface SortCellView<TCoord extends ICoord> {
  readonly coord: TCoord;
  readonly chips: readonly number[] | null;
  /**
   * The top run the goal counts (RN-23), shown above the stack so the
   * player sees how many chips are missing; `0` on an empty cell.
   */
  readonly topRun: number;
}

/** One board the screen shows while a placement resolves (RN-06). */
export type SortFrameView<TCoord extends ICoord> =
  readonly SortCellView<TCoord>[];

/** Chips that travel from one stack to another in a cascade step (RN-21). */
export interface SortTransferView<TCoord extends ICoord> {
  readonly from: TCoord;
  readonly to: TCoord;
  /** The moved run, bottom to top. */
  readonly chips: readonly number[];
}

/**
 * One step of a cascade: the board after it and, for a transfer, the chips
 * that moved, so the screen can animate them; `null` for the placement and
 * for a goal (RN-23).
 */
export interface SortStepView<TCoord extends ICoord> {
  readonly board: SortFrameView<TCoord>;
  readonly transfer: SortTransferView<TCoord> | null;
  readonly clearedAt?: TCoord;
}

/**
 * What a placement did: the steps of its cascade, the goals it completed
 * (RN-23, the combo the screen shows) and the points it added, or the reason
 * the session rejected it, so the screen never guesses.
 */
export type SortPlacementView<TCoord extends ICoord> =
  | {
      readonly kind: 'placed';
      readonly steps: readonly SortStepView<TCoord>[];
      readonly goals: number;
      readonly points: number;
    }
  | {
      readonly kind: 'rejected';
      readonly reason: SortMoveRejectionReason;
      readonly message: string;
    };

/** Read-only view model rendered by `SortGameScreen`. */
export interface SortGameViewModel<TCoord extends ICoord> {
  readonly board: SortFrameView<TCoord>;
  /** The stack the player places next, bottom to top. */
  readonly tray: readonly number[];
  readonly goals: number;
  readonly goalTarget: number;
  readonly score: number;
  readonly moveCount: number;
  /** A placement is still being shown: the session ignores input. */
  readonly isResolving: boolean;
  readonly isOver: boolean;
  readonly seed: number | null;
}

/** The commands the Sort presenter drives its game through (CU-02). */
export interface SortGameCommands<TCoord extends ICoord> {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<
      PlaceStackMove<TCoord>,
      SortGameState,
      SortRejectionReason,
      SortEvent<TCoord>
    >,
    ApplyMoveOutput<SortGameState, SortRejectionReason, SortEvent<TCoord>>
  >;
}

/**
 * Presenter: exposes a Hexa Sort session to the screen, independently of the
 * board geometry. Unlike the other presenters it keeps the session in
 * `ResolvingState` after a placement and returns the cascade as frames, so
 * the screen can show it and call `resolutionDone()` when the animation
 * ends (D-22). Input is ignored meanwhile by the session itself (RN-06).
 */
export class SortGamePresenter<TCoord extends ICoord = HexCoord> {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly playClock: PlayClock;
  private readonly finishOnce: FinishGameOnce;

  constructor(
    private readonly game: SortGameSession<TCoord>,
    private readonly levelId: string,
    /** Goals the level asks for (RN-24), shown next to the counter. */
    private readonly goalTarget: number,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: SortGameCommands<TCoord>,
    clock: IClock,
    private readonly texts: ITextSource = new LanguageTexts(),
  ) {
    this.playClock = new PlayClock(game, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    this.controls = new GameSessionControls(
      game,
      'hexa-sort',
      commands.pause,
      () =>
        this.finish(summarizeSortQuit(game, levelId, this.playClock.elapsedMs)),
    );
  }

  get view(): SortGameViewModel<TCoord> {
    const { state, status, outcome, seed } = this.game;
    return {
      board: toFrameView(this.cells()),
      tray: state.tray.chips,
      goals: state.goals,
      goalTarget: this.goalTarget,
      score: state.score,
      moveCount: state.moveCount,
      isResolving: status === 'resolving',
      isOver: outcome !== null,
      seed,
    };
  }

  rejectionMessage(
    reason: SortMoveRejectionReason,
    messages: Messages = this.texts.messages(),
  ): string {
    if (
      reason === 'resolving' ||
      reason === 'paused' ||
      reason === 'finished'
    ) {
      return messages.common.moveRejected[reason];
    }
    if (reason === 'unexpected') return messages.common.unexpected;
    return messages.sort.moveRejected[reason];
  }

  /**
   * Places the tray stack on `cell` (RN-20). Returns the steps of the
   * cascade, first the board with the placed stack, or the session's reason
   * when it rejected the move (an occupied cell, or one still resolving).
   */
  place(cell: TCoord): SortPlacementView<TCoord> {
    const before = this.cells();
    const stack = this.game.state.tray;
    const result = this.commands.apply
      .execute({ gameId: 'hexa-sort', engine: this.game, move: { cell } })
      .fold<MoveResult<SortRejectionReason, SortEvent<TCoord>> | null>(
        () => null,
        (output) => output.result,
      );
    if (result === null || result.kind === 'rejected') {
      const rejection = result?.reason ?? 'unexpected';
      return {
        kind: 'rejected',
        reason: rejection,
        message: this.rejectionMessage(rejection),
      };
    }
    const { events, points } = result;
    // Frame 0 is the placement; frame i + 1 is the board after event i.
    const steps = cascadeFrames(before, { cell, stack }, events).map(
      (frame, index) => {
        const event = events[index - 1];
        return {
          board: toFrameView(frame),
          transfer: toTransferView(event),
          ...(event?.type === 'GoalCompleted' ? { clearedAt: event.at } : {}),
        };
      },
    );
    const goals = events.filter(
      (event) => event.type === 'GoalCompleted',
    ).length;
    return { kind: 'placed', steps, goals, points };
  }

  /** The screen finished showing the cascade: input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  /** Finishes the game once, or retries after a failed save (CU-07). */
  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null {
    const summary = summarizeSortGame(
      this.game,
      this.levelId,
      this.playClock.elapsedMs,
    );
    if (summary === null) return null;
    return this.finish(summary);
  }

  /** Played result marked unsaved, for when `finishIfOver` returns `Left` or rejects. */
  unsavedResult(): FinishGameOutput | null {
    const summary = summarizeSortGame(
      this.game,
      this.levelId,
      this.playClock.elapsedMs,
    );
    return summary === null ? null : unsavedFinishOutput(summary);
  }

  /** Runs CU-07 once, or retries after a failed save, whether ended or quit. */
  private finish(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    return this.finishOnce.execute(summary);
  }

  private cells(): SortCell<TCoord>[] {
    const { board } = this.game;
    return board.shape.coords.map((coord) => ({
      coord,
      stack: board.cellAt(coord) ?? null,
    }));
  }
}

function toFrameView<TCoord extends ICoord>(
  cells: readonly SortCell<TCoord>[],
): SortFrameView<TCoord> {
  return cells.map(({ coord, stack }) => ({
    coord,
    chips: stack?.chips ?? null,
    topRun: stack?.topRun() ?? 0,
  }));
}

function toTransferView<TCoord extends ICoord>(
  event: SortEvent<TCoord> | undefined,
): SortTransferView<TCoord> | null {
  if (event?.type !== 'StackMerged') return null;
  return {
    from: event.from,
    to: event.to,
    chips: Array<number>(event.count).fill(event.color),
  };
}
