import type { AudioEffectCue } from '@application/ports/audio-player';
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
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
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

import type { GameSessionControls } from '../game-session/game-session-controls';
import {
  GameSessionFrame,
  type FinishedListener,
} from '../game-session/game-session-frame';

/**
 * Why a move did not happen: the session's or the rules' reason, or an
 * `unexpected` failure of the move command, which left the game as it was.
 */
export type FitMoveRejectionReason =
  MoveRejectionReason<FitRejectionReason> | 'unexpected';

/**
 * What a Fit action did: applied, with the sound the screen plays as the
 * piece lands (RF-18, `null` for none), or rejected with its reason.
 */
export type FitMoveOutcome =
  | { readonly kind: 'applied'; readonly sound: AudioEffectCue | null }
  | { readonly kind: 'rejected'; readonly reason: FitMoveRejectionReason };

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
  private readonly frame: GameSessionFrame;

  constructor(
    private readonly game: FitGameSession<TCoord>,
    readonly levelId: string,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: FitGameCommands<TCoord>,
    clock: IClock,
    private readonly texts: ITextSource = new LanguageTexts(),
  ) {
    this.pieceCount = game.state.pendingPieces.length;
    this.frame = new GameSessionFrame(
      game,
      'hexa-fit',
      finishGame,
      commands.pause,
      clock,
      {
        ended: (durationMs) => summarizeFitVictory(game, levelId, durationMs),
        quit: (durationMs) => summarizeFitQuit(game, levelId, durationMs),
      },
    );
    this.controls = this.frame.controls;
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

  /** Stops while paused (RN-07) and once the level is won. */
  get durationMs(): number {
    return this.frame.elapsedMs;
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

  /** Places a tray piece, or moves a placed one, with the landing sound. */
  place(pieceId: PieceId, anchor: TCoord): FitMoveOutcome {
    return this.apply(this.placement(pieceId, anchor), 'fit-place');
  }

  /** Turns a piece; turning makes no sound. */
  rotate(pieceId: PieceId): FitMoveOutcome {
    return this.apply({ kind: 'rotate', pieceId, rotationSteps: 1 }, null);
  }

  remove(pieceId: PieceId): FitMoveOutcome {
    return this.apply({ kind: 'remove', pieceId }, 'move');
  }

  undo(): void {
    this.commands.undo.execute({ gameId: 'hexa-fit', engine: this.game });
  }

  redo(): void {
    this.commands.redo.execute({ gameId: 'hexa-fit', engine: this.game });
  }

  /** Observer: the result once the level is won (CU-07); see the frame. */
  onFinished(listener: FinishedListener): () => void {
    return this.frame.onFinished(listener);
  }

  /** Saves the won level again, after the result screen's retry. */
  retryFinish(): void {
    this.frame.retryFinish();
  }

  private placement(pieceId: PieceId, anchor: TCoord): FitMove<TCoord> {
    const placed = this.game.state.placedPieces.some(
      ({ id }) => id === pieceId,
    );
    return { kind: placed ? 'relocate' : 'place', pieceId, anchor };
  }

  private apply(
    move: FitMove<TCoord>,
    sound: AudioEffectCue | null,
  ): FitMoveOutcome {
    return this.commands.apply
      .execute({ gameId: 'hexa-fit', engine: this.game, move })
      .fold<FitMoveOutcome>(
        () => ({ kind: 'rejected', reason: 'unexpected' }),
        ({ result }) =>
          result.kind === 'rejected'
            ? { kind: 'rejected', reason: result.reason }
            : { kind: 'applied', sound },
      );
  }
}
