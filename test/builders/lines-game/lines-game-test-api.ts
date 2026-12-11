import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { Piece } from '@domain/engine/pieces/piece';
import type {
  LinesGameState,
  PlacePieceMove,
} from '@domain/variants/hexa-lines/lines-game';

import {
  type CellAt,
  DEFAULT_SEED,
  type LinesGame,
  type LinesGameOverrides,
  LinesGameMother,
  MONOMINO,
  DOMINO,
  PENTOMINO,
} from './lines-game-mother';

/** A piece of the tray in primitives, or `null` for a used slot. */
export type TraySlot = { readonly shape: string; readonly rotation: number };

/** A bound on the defeat loop, so a regression fails instead of hanging. */
const MAX_PLACEMENTS = 80;

/** A placement: the tray slot and the cell its centre goes on. */
type Placement = { readonly slot: number; readonly at: CellAt };

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/** The board's occupied cells as `q,r` keys. */
function occupiedCells(game: LinesGame): string[] {
  return game.board.shape.coords
    .filter((cell) => !game.board.isEmpty(cell))
    .map((cell) => cell.key());
}

function describeTray(
  tray: LinesGameState['tray'],
): readonly (TraySlot | null)[] {
  return tray.map((piece) =>
    piece === null ? null : { shape: piece.shape.id, rotation: piece.rotation },
  );
}

function toMove({ slot, at: [q, r] }: Placement): PlacePieceMove {
  return { slot, anchor: new HexCoord(q, r) };
}

/**
 * Testing API: playing Hexa Lines on its hexagonal board (RN-02, RN-08,
 * D-07). `given` only records the configuration and earlier placements;
 * `when` asks the Mother for the game, replays the earlier placements and
 * plays; `then` holds the assertions.
 */
export class LinesGameTestAPI {
  private readonly data: {
    -readonly [K in keyof LinesGameOverrides]: LinesGameOverrides[K];
  } = {};
  private readonly earlier: Placement[] = [];

  private game: LinesGame | null = null;
  private startError: unknown = null;
  private result: string | null = null;
  private stateBefore: LinesGameState | null = null;
  private boardBefore: unknown = null;
  private occupiedBefore: readonly string[] = [];
  private stateAfterPreview: LinesGameState | null = null;
  private initialTray: readonly (TraySlot | null)[] = [];
  private readonly trays: (readonly (TraySlot | null)[])[] = [];
  private nextDeal: readonly (TraySlot | null)[] = [];
  private previewedTray: readonly (TraySlot | null)[] | null = null;
  private trayWithoutPreview: readonly (TraySlot | null)[] = [];

  // GIVEN
  givenTheSeed(seed: number): this {
    this.data.seed = seed;
    return this;
  }

  givenABoardOfRadius(radius: number): this {
    this.data.boardRadius = radius;
    return this;
  }

  givenTheBoardFigure(cells: readonly CellAt[]): this {
    this.data.boardCells = cells;
    return this;
  }

  givenATrayOf(size: number): this {
    this.data.traySize = size;
    return this;
  }

  givenPlacedPiecesAreColoured(color: string): this {
    this.data.placedColor = color;
    return this;
  }

  givenOnlyMonominoesAreDealt(): this {
    return this.givenOnlyTheShapeIsDealt(MONOMINO);
  }

  givenOnlyDominoesAreDealt(): this {
    return this.givenOnlyTheShapeIsDealt(DOMINO);
  }

  givenOnlyPentominoesAreDealt(): this {
    return this.givenOnlyTheShapeIsDealt(PENTOMINO);
  }

  /** The domino weighs far more than the other shapes, which keep weight 1. */
  givenTheDominoDominatesTheDeal(): this {
    return this.givenTheShapeWeights([[DOMINO, 10_000]]);
  }

  givenTheDominoWeighsZero(): this {
    return this.givenTheShapeWeights([[DOMINO, 0]]);
  }

  givenAShapeOutsideTheCatalogIsWeighted(): this {
    return this.givenTheShapeWeights([['not-in-the-catalog', 1]]);
  }

  givenTheSlotWasPlayedAt(slot: number, q: number, r: number): this {
    this.earlier.push({ slot, at: [q, r] });
    return this;
  }

  // WHEN
  whenTheGameStarts(): this {
    try {
      this.started();
    } catch (error) {
      this.startError = error;
    }
    return this;
  }

  /** Plays one placement and records the tray after it. */
  whenTheSlotIsPlayedAt(slot: number, q: number, r: number): this {
    return this.whenTheseAreTheNextPlacements([slot, q, r]);
  }

  /**
   * Plays the placements in order, recording the tray after each one and
   * the deal the source holds before the first.
   */
  whenTheseAreTheNextPlacements(
    ...placements: readonly (readonly [number, number, number])[]
  ): this {
    const game = this.started();
    this.initialTray = describeTray(game.state.tray);
    this.nextDeal = describeTray(
      game.state.source.fork().draw(game.state.tray.length),
    );
    for (const [slot, q, r] of placements) {
      this.stateBefore = game.state;
      this.boardBefore = game.board;
      this.occupiedBefore = occupiedCells(game);
      this.result = this.play(game, { slot, at: [q, r] });
      this.trays.push(describeTray(game.state.tray));
    }
    return this;
  }

  /**
   * Previews the placement before playing it, next to a twin game that plays
   * it without a preview.
   */
  whenThePlacementIsPreviewedBeforeBeingPlayed(
    slot: number,
    q: number,
    r: number,
  ): this {
    const move = toMove({ slot, at: [q, r] });
    const twin = this.started();
    this.game = null;
    const game = this.started();
    this.stateBefore = game.state;
    const preview = game.preview(move);
    this.result = preview.kind;
    if (preview.kind === 'applied') {
      this.previewedTray = describeTray(preview.state.tray);
    }
    this.stateAfterPreview = game.state;
    game.applyMove(move);
    twin.applyMove(move);
    this.trayWithoutPreview = describeTray(twin.state.tray);
    return this;
  }

  /** Plays the first piece that fits, from the first cell, until none fits. */
  whenPiecesArePlayedUntilNoneFits(): this {
    const game = this.started();
    for (let step = 0; step < MAX_PLACEMENTS; step++) {
      const next = firstFittingPlacement(game);
      if (next === undefined) break;
      this.result = this.play(game, next);
      if (this.result !== 'applied') break;
    }
    return this;
  }

  // THEN
  thenTheStartIsRefusedWith(errorType: ErrorType): this {
    expect(this.startError).toBeInstanceOf(errorType);
    return this;
  }

  thenTheGameKeepsItsSeed(seed = DEFAULT_SEED): this {
    expect(this.current().seed).toBe(seed);
    return this;
  }

  thenTheBoardHasCells(count: number): this {
    expect(this.current().board.shape.size).toBe(count);
    return this;
  }

  thenTheBoardIsTheFigure(cells: readonly CellAt[]): this {
    expect(
      this.current().board.shape.coords.map((coord) => coord.key()),
    ).toEqual(cells.map(([q, r]) => `${q},${r}`));
    return this;
  }

  thenTheBoardIsEmpty(): this {
    expect(occupiedCells(this.current())).toEqual([]);
    return this;
  }

  thenTheOccupiedCellsAre(cells: readonly CellAt[]): this {
    expect(new Set(occupiedCells(this.current()))).toEqual(
      new Set(cells.map(([q, r]) => `${q},${r}`)),
    );
    return this;
  }

  thenTheCellHoldsTheColour(q: number, r: number, color: string): this {
    expect(this.current().board.cellAt(new HexCoord(q, r))).toBe(color);
    return this;
  }

  thenTheTrayIsFull(size: number): this {
    const tray = this.current().state.tray;
    expect(tray).toHaveLength(size);
    expect(tray.every((piece) => piece !== null)).toBe(true);
    return this;
  }

  /** Every rotation step 0..5 appears among the dealt pieces. */
  thenEveryRotationIsDealt(): this {
    expect(new Set(this.trayPieces().map((piece) => piece.rotation))).toEqual(
      new Set([0, 1, 2, 3, 4, 5]),
    );
    return this;
  }

  thenSomePieceIsLargerThanOneCell(): this {
    expect(this.trayPieces().some((piece) => piece.shape.size > 1)).toBe(true);
    return this;
  }

  thenEveryDealtPieceIsADomino(): this {
    expect(this.trayPieces().map((piece) => piece.shape.id)).toEqual(
      this.trayPieces().map(() => DOMINO),
    );
    return this;
  }

  thenTheShapeIsDealtInSeveralRotations(): this {
    expect(
      new Set(this.trayPieces().map((piece) => piece.rotation)).size,
    ).toBeGreaterThan(1);
    return this;
  }

  thenThePlacementIsApplied(): this {
    expect(this.result).toBe('applied');
    return this;
  }

  thenThePlacementIsRejectedBecause(reason: string): this {
    expect(this.result).toBe(reason);
    return this;
  }

  /** The rejected placement left the very same state and board, cell by cell. */
  thenNothingChanged(): this {
    expect(this.current().state).toBe(this.stateBefore);
    expect(this.current().board).toBe(this.boardBefore);
    expect(occupiedCells(this.current())).toEqual(this.occupiedBefore);
    return this;
  }

  /** `'piece'` for a dealt slot, `'empty'` for a used one, after each placement. */
  thenTheTrayAfterEachPlacementWas(
    ...trays: readonly (readonly ('piece' | 'empty')[])[]
  ): this {
    expect(
      this.trays
        .slice(0, trays.length)
        .map((tray) => tray.map((slot) => (slot === null ? 'empty' : 'piece'))),
    ).toEqual(trays);
    return this;
  }

  /** Until the refill, every unused slot keeps the very piece it was dealt. */
  thenTheUnusedSlotsKeptTheirPieces(): this {
    this.trays.slice(0, -1).forEach((tray) =>
      tray.forEach((slot, index) => {
        if (slot !== null) expect(slot).toEqual(this.initialTray[index]);
      }),
    );
    return this;
  }

  thenTheTrayIsTheNextDeal(): this {
    expect(describeTray(this.current().state.tray)).toEqual(this.nextDeal);
    return this;
  }

  thenTheMovesPlayedAre(count: number): this {
    expect(this.current().state.moveCount).toBe(count);
    return this;
  }

  thenTheScoreIs(score: number): this {
    expect(this.current().state.score).toBe(score);
    return this;
  }

  thenThePreviewIsApplied(): this {
    expect(this.result).toBe('applied');
    return this;
  }

  thenThePreviewLeftTheGameUntouched(): this {
    expect(this.stateAfterPreview).toBe(this.stateBefore);
    return this;
  }

  /** The tray after playing is the one the preview showed and the twin's. */
  thenTheRefillIsTheSameAsWithoutPreview(): this {
    const tray = describeTray(this.current().state.tray);
    expect(tray).toEqual(this.trayWithoutPreview);
    expect(tray).toEqual(this.previewedTray);
    return this;
  }

  thenTheGameEndsInDefeat(): this {
    expect(this.current().state.moveCount).toBeGreaterThan(0);
    expect(this.current().outcome).toBe('defeat');
    return this;
  }

  private givenTheShapeWeights(
    weights: readonly (readonly [string, number])[],
  ): this {
    this.data.shapeWeights = weights;
    return this;
  }

  /** Every piece dealt is the shape `shape`. */
  private givenOnlyTheShapeIsDealt(shape: string): this {
    return this.givenTheShapeWeights([[shape, 1_000_000]]);
  }

  /** Starts the game once and replays the earlier placements. */
  private started(): LinesGame {
    if (this.game !== null) return this.game;
    const game = LinesGameMother.aLinesGame(this.data);
    this.game = game;
    for (const placement of this.earlier) {
      const result = this.play(game, placement);
      if (result !== 'applied') {
        throw new Error(
          `LinesGameTestAPI: an earlier placement was rejected (${result})`,
        );
      }
    }
    return game;
  }

  /** Plays one placement and closes its resolution; the result in primitives. */
  private play(game: LinesGame, placement: Placement): string {
    const outcome = game.applyMove(toMove(placement));
    if (outcome.kind !== 'applied') return outcome.reason;
    game.resolutionDone();
    return outcome.kind;
  }

  private trayPieces(): Piece<HexCoord>[] {
    return this.current().state.tray.filter((piece) => piece !== null);
  }

  private current(): LinesGame {
    if (this.game === null)
      throw new Error('LinesGameTestAPI: no game was started');
    return this.game;
  }
}

function firstFittingPlacement(game: LinesGame): Placement | undefined {
  for (const [slot, piece] of game.state.tray.entries()) {
    if (piece === null) continue;
    const anchor = game.board.shape.coords.find((cell) =>
      piece
        .cellsAt(cell)
        .every(
          (covered) =>
            game.board.contains(covered) && game.board.isEmpty(covered),
        ),
    );
    if (anchor !== undefined) return { slot, at: [anchor.q, anchor.r] };
  }
  return undefined;
}
