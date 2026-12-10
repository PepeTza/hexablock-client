import type { Board } from '@domain/engine/board/board';
import type { GameOutcome } from '@domain/engine/events/domain-event';
import {
  BaseGameRules,
  type Resolved,
} from '@domain/engine/game/base-game-rules';
import type { GameState } from '@domain/engine/game/game-state';
import {
  SourcedGameRules,
  type SourcedState,
} from '@domain/engine/game/sourced-game-rules';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { IPieceSource } from '@domain/engine/pieces/piece-source';
import type { IScoringPolicy } from '@domain/engine/scoring/scoring-policy';

/*
 * Test variants: the smallest games that exercise the generic engine. None of
 * them is a real HexaBlock variant; they only exist so the engine can be
 * tested without depending on Lines, Fit, Sort or Merge.
 */

// Number game: put a number on an empty cell; it scores its face value (or
// what the scoring policy says) and the game is won when the board is full.
// A negative number makes `resolve` throw after the board copy was changed.

export type PlaceNumber = { readonly cell: HexCoord; readonly value: number };
export type NumberState = GameState & { readonly placed: number };
export type Placed = { readonly value: number };
export type NumberPlaced = {
  readonly type: 'NumberPlaced';
  readonly value: number;
};

export class NumberRules extends BaseGameRules<
  number,
  HexCoord,
  PlaceNumber,
  NumberState,
  Placed,
  NumberPlaced
> {
  protected validate(
    board: Board<number, HexCoord>,
    _: NumberState,
    move: PlaceNumber,
  ): string | null {
    return board.isEmpty(move.cell) ? null : 'cell-taken';
  }

  protected apply(
    board: Board<number, HexCoord>,
    _: NumberState,
    move: PlaceNumber,
  ): void {
    board.place(move.cell, move.value);
  }

  protected resolve(
    _: Board<number, HexCoord>,
    state: NumberState,
    move: PlaceNumber,
  ): Resolved<NumberState, Placed, NumberPlaced> {
    if (move.value < 0) {
      throw new Error('broken rule');
    }
    return {
      state: { ...state, placed: state.placed + 1 },
      resolution: { value: move.value },
      events: [{ type: 'NumberPlaced', value: move.value }],
    };
  }

  protected evaluateEnd(board: Board<number, HexCoord>): GameOutcome | null {
    return board.shape.coords.every((cell) => !board.isEmpty(cell))
      ? 'victory'
      : null;
  }
}

/** Scoring policies of the number game, by name. */
export const NUMBER_SCORING = {
  faceValue: { pointsFor: (r: Placed) => r.value },
  evenDouble: {
    pointsFor: (r: Placed) => (r.value % 2 === 0 ? r.value * 2 : r.value),
  },
} as const satisfies Record<string, IScoringPolicy<Placed>>;

export type NumberScoring = keyof typeof NUMBER_SCORING;

// Colour game: a second variant with other types; never the same colour twice
// in a row, 1 point per colour.

export type Colour = 'red' | 'blue';
export type PlaceColour = { readonly cell: HexCoord; readonly colour: Colour };
export type ColourState = GameState & { readonly last: Colour | null };

export class ColourRules extends BaseGameRules<
  Colour,
  HexCoord,
  PlaceColour,
  ColourState,
  null
> {
  constructor() {
    super({ pointsFor: () => 1 });
  }

  protected validate(
    board: Board<Colour, HexCoord>,
    state: ColourState,
    move: PlaceColour,
  ): string | null {
    if (!board.isEmpty(move.cell)) return 'cell-taken';
    return state.last === move.colour ? 'same colour twice' : null;
  }

  protected apply(
    board: Board<Colour, HexCoord>,
    _: ColourState,
    move: PlaceColour,
  ): void {
    board.place(move.cell, move.colour);
  }

  protected resolve(
    _: Board<Colour, HexCoord>,
    state: ColourState,
    move: PlaceColour,
  ): Resolved<ColourState, null> {
    return { state: { ...state, last: move.colour }, resolution: null };
  }

  protected evaluateEnd(): GameOutcome | null {
    return null;
  }
}

// Dealing game: put a mark on an empty cell and deal one piece to the tray
// per move from the source saved in the state. `resolveWith` spreads the old
// state, so it also carries the old snapshot: `SourcedGameRules` must replace
// it. It can be told to throw after drawing.

export type PlaceMark = { readonly cell: HexCoord };
export type Pieces = IPieceSource<string>;
export interface DealState extends SourcedState<Pieces> {
  readonly tray: readonly string[];
}

export class DealRules extends SourcedGameRules<
  string,
  HexCoord,
  PlaceMark,
  DealState,
  null,
  Pieces
> {
  private resolutions = 0;

  constructor(private readonly failAfterDrawing = false) {
    super({ pointsFor: () => 0 });
  }

  /** How many times the rules resolved a move. */
  get resolveCalls(): number {
    return this.resolutions;
  }

  protected validate(
    board: Board<string, HexCoord>,
    _: DealState,
    move: PlaceMark,
  ): string | null {
    return board.isEmpty(move.cell) ? null : 'cell-taken';
  }

  protected apply(
    board: Board<string, HexCoord>,
    _: DealState,
    move: PlaceMark,
  ): void {
    board.place(move.cell, 'mark');
  }

  protected resolveWith(
    _: Board<string, HexCoord>,
    state: DealState,
    __: PlaceMark,
    source: Pieces,
  ): Resolved<DealState, null> {
    this.resolutions += 1;
    const dealt = source.draw(1);
    if (this.failAfterDrawing) {
      throw new Error('resolution failed');
    }
    return {
      state: { ...state, tray: [...state.tray, ...dealt] },
      resolution: null,
    };
  }

  protected evaluateEnd(): GameOutcome | null {
    return null;
  }
}

/** A piece source that counts how many copies of it are made. */
export class CountingSource implements Pieces {
  constructor(
    private readonly inner: Pieces,
    private readonly counter: { clones: number },
  ) {}

  next(): string | null {
    return this.inner.next();
  }

  draw(count: number): string[] {
    return this.inner.draw(count);
  }

  hasNext(): boolean {
    return this.inner.hasNext();
  }

  clone(): CountingSource {
    this.counter.clones += 1;
    return new CountingSource(this.inner.clone(), this.counter);
  }
}

// Step-recording game: writes down the order in which the template method of
// `BaseGameRules` calls its steps, scoring included.

export type MarkMove = { readonly cell: HexCoord };

export class StepRecordingRules extends BaseGameRules<
  number,
  HexCoord,
  MarkMove,
  GameState,
  null
> {
  constructor(private readonly steps: string[]) {
    super({
      pointsFor: () => {
        steps.push('score');
        return 0;
      },
    });
  }

  protected validate(): string | null {
    this.steps.push('validate');
    return null;
  }

  protected apply(
    board: Board<number, HexCoord>,
    _: GameState,
    move: MarkMove,
  ): void {
    this.steps.push('apply');
    board.place(move.cell, 1);
  }

  protected resolve(
    _: Board<number, HexCoord>,
    state: GameState,
  ): Resolved<GameState, null> {
    this.steps.push('resolve');
    return { state, resolution: null };
  }

  protected evaluateEnd(): GameOutcome | null {
    this.steps.push('evaluateEnd');
    return null;
  }
}
