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
  RedoMoveInput,
  RedoMoveOutput,
} from '@application/use-cases/redo-move';
import type {
  UndoMoveInput,
  UndoMoveOutput,
} from '@application/use-cases/undo-move';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { MoveRejectionReason } from '@domain/engine/game/session-states';
import type { GameEngine } from '@domain/engine/game/game-engine';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import {
  summarizeFitQuit,
  summarizeFitVictory,
} from '@domain/variants/hexa-fit/fit-game';
import type {
  FitMove,
  FitRejectionReason,
} from '@domain/variants/hexa-fit/fit-rules';
import type { FitState, PieceId } from '@domain/variants/hexa-fit/fit-state';

import type { Messages } from '../i18n/messages';
import { LanguageTexts, type ITextSource } from '../i18n/text-source';

import {
  FinishGameOnce,
  unsavedFinishOutput,
} from '../game-session/finish-game-once';
import { GameSessionControls } from '../game-session/game-session-controls';

/**
 * Why a move did not happen: the session's or the rules' reason, or an
 * `unexpected` failure of the move command, which left the game as it was.
 */
export type FitMoveRejectionReason =
  MoveRejectionReason<FitRejectionReason> | 'unexpected';

export type FitGameSession<TCoord extends ICoord> = GameEngine<
  PieceId,
  TCoord,
  FitMove<TCoord>,
  FitState<TCoord>,
  DomainEvent,
  FitRejectionReason
>;

/** The commands the Fit presenter drives its game through (CU-02, CU-04, CU-05). */
export interface FitGameCommands<TCoord extends ICoord> {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<FitMove<TCoord>, FitState<TCoord>, FitRejectionReason>,
    ApplyMoveOutput<FitState<TCoord>, FitRejectionReason>
  >;
  readonly undo: CommandService<
    UndoMoveInput<FitState<TCoord>>,
    UndoMoveOutput<FitState<TCoord>>
  >;
  readonly redo: CommandService<
    RedoMoveInput<FitState<TCoord>>,
    RedoMoveOutput<FitState<TCoord>>
  >;
}

/** Presenter: exposes Fit board, tray and session actions independently of board geometry. */
export class FitGamePresenter<TCoord extends ICoord = HexCoord> {
  readonly pieceCount: number;
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  /** Stops while paused (RN-07) and once the level is won. */
  private readonly playClock: PlayClock;
  private readonly finishOnce: FinishGameOnce;

  constructor(
    private readonly game: FitGameSession<TCoord>,
    readonly levelId: string,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: FitGameCommands<TCoord>,
    clock: IClock,
    private readonly texts: ITextSource = new LanguageTexts(),
  ) {
    this.pieceCount = game.state.pendingPieces.length;
    this.playClock = new PlayClock(game, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    this.controls = new GameSessionControls(
      game,
      'hexa-fit',
      commands.pause,
      () => this.finish(summarizeFitQuit(game, levelId, this.durationMs)),
    );
  }

  get view() {
    const { board, state, canUndo, canRedo, status } = this.game;
    return {
      board: board.shape.coords.map((coord) => ({
        coord,
        pieceId: board.cellAt(coord),
      })),
      tray: state.pendingPieces.map(({ id, piece }) => ({
        id,
        cells: piece.cells(),
        baseCells: piece.shape.cells,
        rotation: piece.rotation,
      })),
      placed: state.placedPieces.map(({ id, anchor }) => ({ id, anchor })),
      moveCount: state.moveCount,
      canUndo,
      canRedo,
      isResolving: status === 'resolving',
    };
  }

  /** The screen finished showing the resolution (RN-06): input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  get durationMs(): number {
    return this.playClock.elapsedMs;
  }

  preview(pieceId: PieceId, anchor: TCoord) {
    const pieces = [
      ...this.game.state.pendingPieces,
      ...this.game.state.placedPieces,
    ];
    const piece = pieces.find(({ id }) => id === pieceId)?.piece;
    return {
      valid:
        this.game.preview(this.placement(pieceId, anchor)).kind === 'applied',
      cells: piece?.cellsAt(anchor) ?? [],
    };
  }

  rejectionMessage(
    reason: FitMoveRejectionReason,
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
    return messages.fit.moveRejected[reason];
  }

  place(pieceId: PieceId, anchor: TCoord): FitMoveRejectionReason | null {
    return this.apply(this.placement(pieceId, anchor));
  }

  rotate(pieceId: PieceId): FitMoveRejectionReason | null {
    return this.apply({ kind: 'rotate', pieceId, rotationSteps: 1 });
  }

  remove(pieceId: PieceId): FitMoveRejectionReason | null {
    return this.apply({ kind: 'remove', pieceId });
  }

  undo(): void {
    this.commands.undo.execute({ gameId: 'hexa-fit', engine: this.game });
  }

  redo(): void {
    this.commands.redo.execute({ gameId: 'hexa-fit', engine: this.game });
  }

  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null {
    const summary = summarizeFitVictory(
      this.game,
      this.levelId,
      this.durationMs,
    );
    if (summary === null) return null;
    return this.finish(summary);
  }

  /** Played result marked unsaved, for when `finishIfOver` returns `Left` or rejects. */
  unsavedResult(): FinishGameOutput | null {
    const summary = summarizeFitVictory(
      this.game,
      this.levelId,
      this.durationMs,
    );
    return summary === null ? null : unsavedFinishOutput(summary);
  }

  /** Runs CU-07 once, or retries after a failed save, whether won or quit. */
  private finish(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    return this.finishOnce.execute(summary);
  }

  private placement(pieceId: PieceId, anchor: TCoord): FitMove<TCoord> {
    const placed = this.game.state.placedPieces.some(
      ({ id }) => id === pieceId,
    );
    return { kind: placed ? 'relocate' : 'place', pieceId, anchor };
  }

  private apply(move: FitMove<TCoord>): FitMoveRejectionReason | null {
    return this.commands.apply
      .execute({ gameId: 'hexa-fit', engine: this.game, move })
      .fold<FitMoveRejectionReason | null>(
        () => 'unexpected',
        ({ result }) => {
          if (result.kind === 'rejected') return result.reason;
          return null;
        },
      );
  }
}
