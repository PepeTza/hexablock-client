import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import { CommandHistory } from '@domain/engine/commands/command-history';
import type {
  EventListener,
  ListenerErrorHandler,
  SessionEvent,
} from '@domain/engine/events/domain-event';
import { GameEngine } from '@domain/engine/game/game-engine';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import { FixedPieceSource } from '@domain/engine/pieces/fixed-piece-source';
import { RandomPieceSource } from '@domain/engine/pieces/random-piece-source';
import { SeededRandom } from '@domain/engine/random/seeded-random';
import { Snapshot } from '@domain/engine/state/snapshot';

import {
  ColourRules,
  CountingSource,
  type DealState,
  DealRules,
  NUMBER_SCORING,
  NumberRules,
  type NumberScoring,
  type Pieces,
  type PlaceMark,
  type PlaceNumber,
  type NumberPlaced,
} from './test-variants';

/** An undo policy by name, or the full configuration of the history. */
export type UndoPolicy =
  | 'disabled'
  | 'singleUndo'
  | 'unlimited'
  | {
      readonly allowancePerMove: number;
      readonly allowRedo: boolean;
      readonly maxDepth?: number;
    };

export type NumberEvent = SessionEvent<PlaceNumber, NumberPlaced>;
export type DealEvent = SessionEvent<PlaceMark>;

export interface NumberGameOverrides {
  readonly radius?: number;
  readonly scoring?: NumberScoring;
  readonly undo?: UndoPolicy;
  /** Fakes of the Testing API that must also receive `GameStarted`. */
  readonly listeners?: readonly EventListener<NumberEvent>[];
  readonly onListenerError?: ListenerErrorHandler<NumberEvent>;
}

export interface DealingOverrides {
  readonly radius?: number;
  /** Pieces dealt in this order; ignored when `randomPool` is given. */
  readonly pieces?: readonly string[];
  /** Pieces dealt at random (uniform) with `seed`. */
  readonly randomPool?: readonly string[];
  readonly seed?: number;
  readonly undo?: UndoPolicy;
  /** Counts the copies made of the source (`CountingSource`). */
  readonly cloneCounter?: { clones: number };
  readonly failAfterDrawing?: boolean;
}

/** The start of a dealing game played on the rules alone, without engine. */
export interface DealingStart {
  readonly rules: DealRules;
  readonly state: DealState;
  /** The source the state captured, still live: the test may advance it. */
  readonly source: Pieces;
  readonly board: () => Board<string, HexCoord>;
  /** The seed of the random pool (the default one when the pieces are fixed). */
  readonly seed: number;
  /** The pieces of a fixed source, in dealing order; empty for a random pool. */
  readonly pieces: readonly string[];
}

export type NumberGame = ReturnType<typeof GameSessionMother.aNumberGame>;
export type ColourGame = ReturnType<typeof GameSessionMother.aColourGame>;
export type DealingGame = ReturnType<typeof GameSessionMother.aDealingGame>;

export const DEFAULT_SEED = 42;
export const DEFAULT_PIECES: readonly string[] = ['a', 'b', 'c'];

const geometry = new HexGeometry();

/**
 * Object Mother (test data): game sessions of the generic engine, played with
 * the test variants of `test-variants.ts`. `aNumberGame` is the neutral actor
 * (radius 1, face value, no undo); `aColourGame` is a second variant on the
 * same engine; `aDealingGame` deals pieces from a source saved in the state.
 * The engine's own rules refuse an invalid configuration (RangeError from
 * `CommandHistory`); the builders refuse test data that makes no sense.
 *
 * Exceptions to the standard, kept on purpose: each variant has its own
 * assembler, because the variants have different types and one `build` would
 * need casts; `aDealingStart` is public so the rules can be played without
 * the engine; and the overrides accept the Testing API's listeners, error
 * handler and clone counter, because `GameStarted` only reaches the listeners
 * given at the start.
 */
export class GameSessionMother {
  static aNumberGame(overrides: NumberGameOverrides = {}) {
    return GameEngine.start({
      board: GameSessionMother.board<number>(overrides.radius ?? 1),
      state: { score: 0, moveCount: 0, placed: 0 },
      rules: new NumberRules(NUMBER_SCORING[overrides.scoring ?? 'faceValue']),
      seed: DEFAULT_SEED,
      history: GameSessionMother.history<PlaceNumber>(overrides.undo),
      listeners: overrides.listeners,
      onListenerError: overrides.onListenerError,
    });
  }

  static aColourGame() {
    return GameEngine.start({
      board: GameSessionMother.board<'red' | 'blue'>(1),
      state: { score: 0, moveCount: 0, last: null },
      rules: new ColourRules(),
      seed: null,
    });
  }

  static aDealingGame(overrides: DealingOverrides = {}) {
    const start = GameSessionMother.aDealingStart(overrides);
    return GameEngine.start({
      board: start.board(),
      state: start.state,
      rules: start.rules,
      seed: overrides.randomPool === undefined ? null : start.seed,
      history: GameSessionMother.history<PlaceMark>(overrides.undo),
    });
  }

  static aDealingStart(overrides: DealingOverrides = {}): DealingStart {
    const seed = overrides.seed ?? DEFAULT_SEED;
    const pool = overrides.randomPool;
    if (pool !== undefined && pool.length === 0) {
      throw new Error('GameSessionMother: refused an empty random pool');
    }
    const plain: Pieces =
      pool === undefined
        ? new FixedPieceSource(overrides.pieces ?? DEFAULT_PIECES)
        : RandomPieceSource.uniform(pool, new SeededRandom(seed));
    const counter = overrides.cloneCounter;
    const source =
      counter === undefined ? plain : new CountingSource(plain, counter);
    const radius = overrides.radius ?? 2;
    return {
      rules: new DealRules(overrides.failAfterDrawing ?? false),
      state: { score: 0, moveCount: 0, tray: [], source: Snapshot.of(source) },
      source,
      board: () => GameSessionMother.board<string>(radius),
      seed,
      pieces: pool === undefined ? (overrides.pieces ?? DEFAULT_PIECES) : [],
    };
  }

  private static board<TCell extends NonNullable<unknown>>(
    radius: number,
  ): Board<TCell, HexCoord> {
    return new Board<TCell, HexCoord>(
      BoardShape.ofRadius(geometry, radius),
      geometry,
    );
  }

  private static history<TMove>(
    undo: UndoPolicy = 'disabled',
  ): CommandHistory<TMove> {
    if (undo === 'disabled') return CommandHistory.disabled<TMove>();
    if (undo === 'singleUndo') return CommandHistory.singleUndo<TMove>();
    if (undo === 'unlimited') return CommandHistory.unlimited<TMove>();
    return new CommandHistory<TMove>(undo);
  }
}

/** A cell of the hex board, from its axial coordinates. */
export const cell = (q: number, r: number): HexCoord => new HexCoord(q, r);
