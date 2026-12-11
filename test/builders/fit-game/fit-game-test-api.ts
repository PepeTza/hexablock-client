import type { GameOutcome } from '@domain/engine/events/domain-event';
import type {
  GameStatus,
  MoveResult,
} from '@domain/engine/game/session-states';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import {
  summarizeFitQuit,
  summarizeFitVictory,
} from '@domain/variants/hexa-fit/fit-game';
import type {
  FitMove,
  FitRejectionReason,
} from '@domain/variants/hexa-fit/fit-rules';
import type { PieceId } from '@domain/variants/hexa-fit/fit-state';

import {
  type FitCell,
  type FitFigure,
  type FitGeometry,
  type FitPieceShape,
  type FitPositionOn,
  FitGameMother,
} from './fit-game-mother';

/** A piece of the tray by its place in it, or one the tray never had. */
export type FitPieceRef =
  'first piece' | 'second piece' | 'third piece' | 'a missing piece';

const PIECE_IDS: Readonly<Record<FitPieceRef, PieceId>> = {
  'first piece': 0,
  'second piece': 1,
  'third piece': 2,
  'a missing piece': 99,
};

/** The level the summaries are written for. */
const LEVEL_ID = 'fit-01';

/** A move told with the names the test uses. */
type NamedMove =
  | {
      readonly kind: 'place';
      readonly piece: FitPieceRef;
      readonly cell: FitCell;
      readonly rotationSteps?: number;
    }
  | {
      readonly kind: 'relocate';
      readonly piece: FitPieceRef;
      readonly cell: FitCell;
    }
  | { readonly kind: 'remove'; readonly piece: FitPieceRef }
  | {
      readonly kind: 'rotate';
      readonly piece: FitPieceRef;
      readonly rotationSteps: number;
    };

type Step =
  | {
      readonly kind: 'move';
      readonly move: NamedMove;
      readonly settle: boolean;
    }
  | { readonly kind: 'undo' };

type PreviewResult =
  | { readonly kind: 'rejected' }
  | { readonly kind: 'applied'; readonly outcome: GameOutcome | null };

/**
 * The session seen without its coordinate type: everything the Testing API
 * asks of it, by cell and piece names. One per geometry, built by `tableOn`.
 */
interface FitTable {
  readonly moveCount: number;
  readonly pendingIds: readonly PieceId[];
  readonly status: GameStatus;
  readonly outcome: GameOutcome | null;
  readonly canRedo: boolean;
  /** The state object, to tell whether a move replaced it. */
  readonly stateIdentity: unknown;
  /** The piece object a pending entry holds, to tell whether it turned. */
  pendingPiece(id: PieceId): unknown;
  apply(move: NamedMove): MoveResult<FitRejectionReason>;
  preview(move: NamedMove): PreviewResult;
  resolutionDone(): void;
  undo(): boolean;
  redo(): boolean;
  occupant(cell: FitCell): PieceId | undefined;
  /** Every cell of the figure with the piece on it, in the figure's order. */
  occupancy(): readonly (PieceId | undefined)[];
  summarizeVictory(durationMs: number): FinishedGameSummary | null;
  summarizeQuit(durationMs: number): FinishedGameSummary;
}

/**
 * Testing API: a Hexa Fit session (RN-14 to RN-18, CU-02, CU-06). `given`
 * records the geometry, the figure, the tray and the moves already played;
 * `when` asks the Mother for the session, replays them and plays one more
 * move, preview, undo, redo or summary; `then` checks the board, the tray,
 * the move count and the outcome.
 */
export class FitGameTestAPI {
  private geometry: FitGeometry = 'hexagonal';
  private figure: FitFigure | undefined;
  private pieces: readonly FitPieceShape[] | undefined;
  private readonly steps: Step[] = [];

  private started: FitTable | null = null;
  /** The tray at the start of the game, before the given moves. */
  private trayBefore = 0;
  private stateBefore: unknown = null;
  private occupancyBefore: readonly (PieceId | undefined)[] = [];
  private readonly piecesBefore = new Map<PieceId, unknown>();
  private result: MoveResult<FitRejectionReason> | null = null;
  private previewed: PreviewResult | null = null;
  private readonly undos: boolean[] = [];
  private redone: boolean | null = null;
  private summary: FinishedGameSummary | null | undefined;
  private durationMs = 0;

  // GIVEN
  givenTheGeometry(geometry: FitGeometry): this {
    this.geometry = geometry;
    return this;
  }

  givenTheFigure(figure: FitFigure): this {
    this.figure = figure;
    return this;
  }

  givenTheTray(...pieces: FitPieceShape[]): this {
    this.pieces = pieces;
    return this;
  }

  givenPlaced(piece: FitPieceRef, cell: FitCell): this {
    return this.record({ kind: 'place', piece, cell }, true);
  }

  /** The placement is played, but its resolution has not finished yet. */
  givenPlacedWhileItsResolutionPlays(piece: FitPieceRef, cell: FitCell): this {
    return this.record({ kind: 'place', piece, cell }, false);
  }

  givenRelocated(piece: FitPieceRef, cell: FitCell): this {
    return this.record({ kind: 'relocate', piece, cell }, true);
  }

  givenRemoved(piece: FitPieceRef): this {
    return this.record({ kind: 'remove', piece }, true);
  }

  givenUndone(times = 1): this {
    for (let undo = 0; undo < times; undo++) this.steps.push({ kind: 'undo' });
    return this;
  }

  // WHEN
  whenPlacing(piece: FitPieceRef, cell: FitCell, rotationSteps?: number): this {
    return this.play(
      rotationSteps === undefined
        ? { kind: 'place', piece, cell }
        : { kind: 'place', piece, cell, rotationSteps },
    );
  }

  whenRelocating(piece: FitPieceRef, cell: FitCell): this {
    return this.play({ kind: 'relocate', piece, cell });
  }

  whenRemoving(piece: FitPieceRef): this {
    return this.play({ kind: 'remove', piece });
  }

  whenRotating(piece: FitPieceRef, rotationSteps: number): this {
    return this.play({ kind: 'rotate', piece, rotationSteps });
  }

  whenPreviewing(
    piece: FitPieceRef,
    cell: FitCell,
    rotationSteps?: number,
  ): this {
    this.previewed = this.table().preview(
      rotationSteps === undefined
        ? { kind: 'place', piece, cell }
        : { kind: 'place', piece, cell, rotationSteps },
    );
    return this;
  }

  whenUndoing(times = 1): this {
    const table = this.table();
    for (let undo = 0; undo < times; undo++) this.undos.push(table.undo());
    return this;
  }

  whenRedoing(): this {
    this.redone = this.table().redo();
    return this;
  }

  whenTheVictoryIsSummarizedAfter(seconds: number): this {
    this.durationMs = seconds * 1000;
    this.summary = this.table().summarizeVictory(this.durationMs);
    return this;
  }

  whenTheGameIsQuitAfter(seconds: number): this {
    this.durationMs = seconds * 1000;
    this.summary = this.table().summarizeQuit(this.durationMs);
    return this;
  }

  // THEN
  thenTheMoveIsApplied(): this {
    expect(this.played().kind).toBe('applied');
    return this;
  }

  thenTheMoveIsRejectedBecause(reason: FitRejectionReason): this {
    expect(this.played()).toEqual({ kind: 'rejected', reason });
    return this;
  }

  thenTheMoveCompletesTheFigure(): this {
    expect(this.played()).toMatchObject({
      kind: 'applied',
      pendingOutcome: 'victory',
    });
    return this;
  }

  thenTheMoveLeavesTheFigureOpen(): this {
    expect(this.played()).toMatchObject({
      kind: 'applied',
      pendingOutcome: null,
    });
    return this;
  }

  thenTheCellHolds(cell: FitCell, piece: FitPieceRef): this {
    expect(this.table().occupant(cell)).toBe(PIECE_IDS[piece]);
    return this;
  }

  thenTheCellIsEmpty(cell: FitCell): this {
    expect(this.table().occupant(cell)).toBeUndefined();
    return this;
  }

  thenTheMovesPlayedAre(count: number): this {
    expect(this.table().moveCount).toBe(count);
    return this;
  }

  /** The pieces still waiting in the tray, in order. */
  thenTheTrayHolds(...pieces: FitPieceRef[]): this {
    expect(this.table().pendingIds).toEqual(pieces.map((p) => PIECE_IDS[p]));
    return this;
  }

  /** The board, the tray and the move count are as before the `when`. */
  thenNothingChanged(): this {
    const table = this.table();
    expect(table.stateIdentity).toBe(this.stateBefore);
    expect(table.occupancy()).toEqual(this.occupancyBefore);
    return this;
  }

  thenTheGameIsWon(): this {
    expect(this.table().outcome).toBe('victory');
    return this;
  }

  thenTheGameIsStillPlaying(): this {
    expect(this.table().status).toBe('playing');
    return this;
  }

  thenThePreviewIsApplied(): this {
    expect(this.preview().kind).toBe('applied');
    return this;
  }

  thenThePreviewWins(): this {
    expect(this.preview()).toEqual({ kind: 'applied', outcome: 'victory' });
    return this;
  }

  thenThePreviewIsRejected(): this {
    expect(this.preview().kind).toBe('rejected');
    return this;
  }

  /** As at the start: the board is empty, the whole tray waits, no move counted. */
  thenTheGameIsUntouched(): this {
    const table = this.table();
    expect(table.occupancy().every((id) => id === undefined)).toBe(true);
    expect(table.pendingIds).toHaveLength(this.trayBefore);
    expect(table.moveCount).toBe(0);
    return this;
  }

  /** The piece waits in the tray with the orientation it had at the start. */
  thenThePieceKeepsItsOrientation(piece: FitPieceRef): this {
    const id = PIECE_IDS[piece];
    expect(this.table().pendingPiece(id)).toBe(this.piecesBefore.get(id));
    return this;
  }

  thenEveryUndoIsAccepted(): this {
    expect(this.undos.length).toBeGreaterThan(0);
    expect(this.undos.every((accepted) => accepted)).toBe(true);
    return this;
  }

  thenTheRedoIsAccepted(): this {
    expect(this.redone).toBe(true);
    return this;
  }

  thenNothingIsLeftToRedo(): this {
    expect(this.table().canRedo).toBe(false);
    expect(this.table().redo()).toBe(false);
    return this;
  }

  /** A won level, scored by its moves and its active play time (RN-18). */
  thenTheSummaryIsAVictoryScoring(points: number, moves: number): this {
    return this.thenTheSummaryIs('victory', points, moves);
  }

  /** A quit that keeps the progress as it was (CU-07 A1). */
  thenTheSummaryIsAQuitScoring(points: number, moves: number): this {
    return this.thenTheSummaryIs('quit', points, moves);
  }

  thenThereIsNoVictorySummary(): this {
    expect(this.summary).toBeNull();
    return this;
  }

  private thenTheSummaryIs(
    reason: 'victory' | 'quit',
    score: number,
    moveCount: number,
  ): this {
    expect(this.summary).toEqual({
      gameId: 'hexa-fit',
      levelId: LEVEL_ID,
      reason,
      score,
      moveCount,
      durationMs: this.durationMs,
      seed: null,
    });
    return this;
  }

  private record(move: NamedMove, settle: boolean): this {
    this.steps.push({ kind: 'move', move, settle });
    return this;
  }

  private play(move: NamedMove): this {
    const table = this.table();
    this.stateBefore = table.stateIdentity;
    this.occupancyBefore = table.occupancy();
    this.result = table.apply(move);
    if (this.result.kind === 'applied') table.resolutionDone();
    return this;
  }

  /** The session, asked of the Mother once and brought to the given moves. */
  private table(): FitTable {
    if (this.started !== null) return this.started;
    const position = FitGameMother.aFitGame({
      geometry: this.geometry,
      figure: this.figure,
      pieces: this.pieces,
    });
    // Both branches are the same call: TypeScript cannot infer the coordinate
    // type from the union, so each branch narrows it first.
    const table =
      position.geometry === 'hexagonal' ? tableOn(position) : tableOn(position);
    this.trayBefore = table.pendingIds.length;
    for (const id of table.pendingIds)
      this.piecesBefore.set(id, table.pendingPiece(id));
    for (const step of this.steps) {
      if (step.kind === 'undo') {
        table.undo();
        continue;
      }
      const result = table.apply(step.move);
      if (result.kind !== 'applied') {
        throw new Error(
          `FitGameTestAPI: a given move was rejected (${result.reason})`,
        );
      }
      if (step.settle) table.resolutionDone();
    }
    this.started = table;
    return table;
  }

  private played(): MoveResult<FitRejectionReason> {
    if (this.result === null)
      throw new Error('FitGameTestAPI: no move was played');
    return this.result;
  }

  private preview(): PreviewResult {
    if (this.previewed === null)
      throw new Error('FitGameTestAPI: no move was previewed');
    return this.previewed;
  }
}

/** The session behind the names: one generic adapter for either geometry. */
function tableOn<TCoord extends ICoord>({
  game,
  cells,
}: FitPositionOn<TCoord>): FitTable {
  const cellAt = (name: FitCell): TCoord => {
    const cell = cells.get(name);
    if (cell === undefined)
      throw new Error(`FitGameTestAPI: the figure has no ${name}`);
    return cell;
  };
  const toMove = (move: NamedMove): FitMove<TCoord> => {
    const pieceId = PIECE_IDS[move.piece];
    switch (move.kind) {
      case 'place':
        return move.rotationSteps === undefined
          ? { pieceId, anchor: cellAt(move.cell) }
          : {
              pieceId,
              anchor: cellAt(move.cell),
              rotationSteps: move.rotationSteps,
            };
      case 'relocate':
        return { kind: 'relocate', pieceId, anchor: cellAt(move.cell) };
      case 'remove':
        return { kind: 'remove', pieceId };
      case 'rotate':
        return { kind: 'rotate', pieceId, rotationSteps: move.rotationSteps };
    }
  };
  return {
    get moveCount() {
      return game.state.moveCount;
    },
    get pendingIds() {
      return game.state.pendingPieces.map(({ id }) => id);
    },
    get status() {
      return game.status;
    },
    get outcome() {
      return game.outcome;
    },
    get canRedo() {
      return game.canRedo;
    },
    get stateIdentity() {
      return game.state;
    },
    pendingPiece: (id) =>
      game.state.pendingPieces.find((entry) => entry.id === id)?.piece,
    apply: (move) => game.applyMove(toMove(move)),
    preview: (move) => {
      const outcome = game.preview(toMove(move));
      return outcome.kind === 'applied'
        ? { kind: 'applied', outcome: outcome.outcome }
        : { kind: 'rejected' };
    },
    resolutionDone: () => game.resolutionDone(),
    undo: () => game.undo(),
    redo: () => game.redo(),
    occupant: (name) => game.board.cellAt(cellAt(name)),
    occupancy: () => [...cells.values()].map((cell) => game.board.cellAt(cell)),
    summarizeVictory: (durationMs) =>
      summarizeFitVictory(game, LEVEL_ID, durationMs),
    summarizeQuit: (durationMs) => summarizeFitQuit(game, LEVEL_ID, durationMs),
  };
}
