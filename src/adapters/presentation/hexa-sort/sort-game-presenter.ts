import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type { AudioEffectCue } from '@application/ports/audio-player';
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
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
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

import type { GameSessionControls } from '../game-session/game-session-controls';
import { comboNotes } from '../game-session/game-sounds';
import {
  GameSessionFrame,
  type FinishedListener,
} from '../game-session/game-session-frame';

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
  /** The clicks the screen plays as chips land, rising in pitch (RF-18). */
  readonly clicks: readonly SortChipClick[];
}

/** One click of a transfer: the chip (index in `chips`) it plays with. */
export interface SortChipClick {
  readonly chip: number;
  readonly sound: AudioEffectCue;
}

/** At most this many clicks per transfer, so a tall run does not rattle. */
const MAX_CLICKS = 8;
const CHIP_PITCHES = [
  'sort-chip-low',
  'sort-chip-mid',
  'sort-chip-high',
] as const;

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
      readonly sounds: SortSounds;
    }
  | {
      readonly kind: 'rejected';
      readonly reason: SortMoveRejectionReason;
      readonly message: string;
    };

/** The sounds of a placement besides the chip clicks of each transfer. */
export interface SortSounds {
  /** As the stack lands. */
  readonly place: AudioEffectCue;
  /** One rising note per completed goal, with its notice. */
  readonly goals: readonly AudioEffectCue[];
}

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
  private readonly frame: GameSessionFrame;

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
    this.frame = new GameSessionFrame(
      game,
      'hexa-sort',
      finishGame,
      commands.pause,
      clock,
      {
        ended: (durationMs) => summarizeSortGame(game, levelId, durationMs),
        quit: (durationMs) => summarizeSortQuit(game, levelId, durationMs),
      },
    );
    this.controls = this.frame.controls;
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
    return {
      kind: 'placed',
      steps,
      goals,
      points,
      sounds: { place: 'move', goals: comboNotes(goals) },
    };
  }

  /** The screen finished showing the cascade: input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  /** Observer: the result once the game has ended (CU-07); see the frame. */
  onFinished(listener: FinishedListener): () => void {
    return this.frame.onFinished(listener);
  }

  /** Saves the ended game again, after the result screen's retry. */
  retryFinish(): void {
    this.frame.retryFinish();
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
    clicks: chipClicks(event.count),
  };
}

/**
 * The clicks of a run of `count` chips: up to `MAX_CLICKS`, spread over the
 * run from its first to its last chip, the pitch rising in three steps.
 */
function chipClicks(count: number): SortChipClick[] {
  const clicks = Math.min(count, MAX_CLICKS);
  return Array.from({ length: clicks }, (_, index) => ({
    chip: clicks === 1 ? 0 : Math.round((index * (count - 1)) / (clicks - 1)),
    sound:
      CHIP_PITCHES[Math.floor((index * CHIP_PITCHES.length) / clicks)] ??
      'sort-chip-high',
  }));
}
