import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { HexCoord } from '@domain/engine/hex/hex-coord';

import type { CellAt } from './dealing-game-test-api';
import {
  cell,
  type DealingOverrides,
  type DealingStart,
  GameSessionMother,
} from './game-session-mother';
import { type DealState, StepRecordingRules } from './test-variants';

/**
 * Testing API: the rules of a variant played on their own, without engine
 * (`BaseGameRules`, `SourcedGameRules` and the `Snapshot` of the source they
 * keep in the state). `given` records the source and the earlier moves;
 * `when` asks the Mother for the starting state and plays the rules; `then`
 * checks the resulting states and the untouched starting one.
 */
export class GameRulesTestAPI {
  private readonly data: {
    -readonly [K in keyof DealingOverrides]: DealingOverrides[K];
  } = {};
  private readonly cloneCounter = { clones: 0 };
  private readonly earlier: CellAt[] = [];
  private takenCell: CellAt | null = null;
  private sourceAdvance = 0;

  private start: DealingStart | null = null;
  private saved: DealState | null = null;
  private results: DealState[] = [];
  private rejectedFor: string | null = null;
  private clonesBefore = 0;
  private failure: unknown = null;
  private readonly steps: string[] = [];
  private snapshotMembers: readonly unknown[] = [];

  // GIVEN
  givenThePieces(pieces: readonly string[]): this {
    this.data.pieces = pieces;
    return this;
  }

  /** A fixed source, or a uniform pool on a `SeededRandom` with seed 7. */
  givenASourceThatIs(kind: 'fixed' | 'seeded-random'): this {
    return kind === 'fixed'
      ? this.givenThePieces(['a', 'b', 'c'])
      : this.givenARandomPool(['a', 'b', 'c', 'd', 'e'], 7);
  }

  givenARandomPool(pool: readonly string[], seed: number): this {
    this.data.randomPool = pool;
    this.data.seed = seed;
    return this;
  }

  givenTheRulesFailAfterDrawing(): this {
    this.data.failAfterDrawing = true;
    return this;
  }

  givenTheCopiesOfTheSourceAreCounted(): this {
    this.data.cloneCounter = this.cloneCounter;
    return this;
  }

  givenTheCellIsTaken(...at: CellAt): this {
    this.takenCell = at;
    return this;
  }

  /** The game was saved after these moves: the state the replays start from. */
  givenAGameSavedAfterPlaying(...cells: readonly CellAt[]): this {
    this.earlier.push(...cells);
    return this;
  }

  /** The live source the game captured deals `count` pieces after the start. */
  givenTheOriginalSourceDealsAfterTheStart(count: number): this {
    this.sourceAdvance = count;
    return this;
  }

  // WHEN
  /** Plays each cell from the result of the previous one, on one board. */
  whenPlayingInARow(...cells: readonly CellAt[]): this {
    const start = this.ready();
    const board = this.boardFor(start);
    let state = this.savedState();
    this.clonesBefore = this.cloneCounter.clones;
    try {
      for (const [q, r] of cells) {
        const outcome = start.rules.play(board, state, { cell: cell(q, r) });
        if (outcome.kind === 'rejected') {
          this.rejectedFor = outcome.reason;
          return this;
        }
        state = outcome.state;
        this.results.push(state);
      }
    } catch (error) {
      this.failure = error;
    }
    return this;
  }

  /** Plays each cell from the same saved state, on a new board each time. */
  whenReplayingFromTheSavedState(...cells: readonly CellAt[]): this {
    const start = this.ready();
    const saved = this.savedState();
    for (const [q, r] of cells) {
      const outcome = start.rules.play(start.board(), saved, {
        cell: cell(q, r),
      });
      if (outcome.kind === 'applied') this.results.push(outcome.state);
    }
    return this;
  }

  whenTheStepRecordingRulesPlay(): this {
    const geometry = new HexGeometry();
    const board = new Board<number, HexCoord>(
      BoardShape.ofRadius(geometry, 1),
      geometry,
    );
    new StepRecordingRules(this.steps).play(
      board,
      { score: 0, moveCount: 0 },
      { cell: cell(0, 0) },
    );
    return this;
  }

  whenReadingTheStartingSnapshot(): this {
    const snapshot = this.ready().state.source;
    // @ts-expect-error a snapshot cannot be advanced: it only forks copies
    const draw: unknown = snapshot.draw;
    // @ts-expect-error a snapshot cannot be advanced: it only forks copies
    const next: unknown = snapshot.next;
    this.snapshotMembers = [draw, next];
    return this;
  }

  // THEN
  thenTheTrayIs(tray: readonly string[]): this {
    expect(this.results.at(-1)?.tray).toEqual(tray);
    return this;
  }

  thenTheStartingStateIsUntouched(): this {
    const state = this.ready().state;
    expect(state.tray).toEqual([]);
    return this.thenTheStartingSourceStillDeals(this.ready().pieces);
  }

  thenTheStartingSourceStillDeals(pieces: readonly string[]): this {
    const source = this.ready().state.source.fork();
    expect(source.draw(pieces.length)).toEqual(pieces);
    return this;
  }

  thenBothReplaysDealtTheSamePieces(): this {
    const [first, second] = this.results;
    expect(first?.tray).toHaveLength(this.savedState().tray.length + 1);
    expect(second?.tray).toEqual(first?.tray);
    return this;
  }

  thenTheReplaysKeepTheSavedTray(): this {
    const saved = this.savedState().tray;
    this.results.forEach((state) =>
      expect(state.tray.slice(0, saved.length)).toEqual(saved),
    );
    return this;
  }

  thenThePlayFailsWith(message: string): this {
    expect(this.failure).toBeInstanceOf(Error);
    expect(this.failure).toHaveProperty('message', message);
    return this;
  }

  thenTheMoveIsRejectedFor(reason: string): this {
    expect(this.rejectedFor).toBe(reason);
    return this;
  }

  thenTheRulesNeverResolved(): this {
    expect(this.ready().rules.resolveCalls).toBe(0);
    return this;
  }

  thenTheSourceIsNotCopied(): this {
    expect(this.cloneCounter.clones).toBe(this.clonesBefore);
    return this;
  }

  thenTheStepsAre(steps: readonly string[]): this {
    expect(this.steps).toEqual(steps);
    return this;
  }

  /** Compile-time check, enforced by `npm run typecheck`. */
  thenTheSnapshotCannotDeal(): this {
    expect(this.snapshotMembers).toEqual([undefined, undefined]);
    return this;
  }

  // Helpers
  private ready(): DealingStart {
    if (this.start !== null) return this.start;
    const start = GameSessionMother.aDealingStart(this.data);
    start.source.draw(this.sourceAdvance);
    this.start = start;
    return start;
  }

  private boardFor(start: DealingStart) {
    const board = start.board();
    if (this.takenCell !== null) board.place(cell(...this.takenCell), 'mark');
    return board;
  }

  /** The starting state, played forward through the earlier moves. */
  private savedState(): DealState {
    if (this.saved !== null) return this.saved;
    const start = this.ready();
    let state = start.state;
    for (const [q, r] of this.earlier) {
      const outcome = start.rules.play(start.board(), state, {
        cell: cell(q, r),
      });
      if (outcome.kind === 'rejected') {
        throw new Error(`GameRulesTestAPI: earlier move ${q},${r} rejected`);
      }
      state = outcome.state;
    }
    this.saved = state;
    return state;
  }
}
