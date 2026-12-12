import type { Board } from '@domain/engine/board/board';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { cascadeFrames } from '@domain/variants/hexa-sort/cascade-frames';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import {
  resolveCascade,
  type SortEvent,
  type SortResolution,
} from '@domain/variants/hexa-sort/resolve-cascade';
import { DEFAULT_CLEAR_AT } from '@domain/variants/hexa-sort/sort-rules';

import {
  type CascadeCell,
  type Colour,
  type Run,
  type StackOn,
  CASCADE_CELLS,
  COLOUR_INDEX,
  SortBoardMother,
  chipsOf,
} from './sort-board-mother';

/** A cascade event told with the names the test uses. */
export type NamedEvent =
  | {
      readonly type: 'StackMerged';
      readonly from: CascadeCell;
      readonly to: CascadeCell;
      readonly color: Colour;
      readonly count: number;
    }
  | {
      readonly type: 'GoalCompleted';
      readonly at: CascadeCell;
      readonly color: Colour;
      readonly chips: number;
    };

interface Resolved {
  readonly board: Board<ColorStack, HexCoord>;
  readonly resolution: SortResolution;
  readonly events: readonly SortEvent<HexCoord>[];
}

/**
 * Testing API: the Hexa Sort cascade on a fixed board (RN-21 to RN-23) and
 * the frames a screen replays from it (RN-06). The game cannot reach these
 * positions: the goal size is fixed at 10 there, and ties need exact stacks.
 * `given` records the stacks and the goal size; `when` asks the Mother for
 * the board and resolves the cascade from one cell; `then` checks the board,
 * the resolution, the events and the frames.
 */
export class SortCascadeTestAPI {
  private readonly stacks: StackOn[] = [];
  private clearAt = DEFAULT_CLEAR_AT;

  private before: { coord: HexCoord; stack: ColorStack | null }[] = [];
  private resolved: Resolved | null = null;
  private twice: readonly Resolved[] = [];

  // GIVEN
  givenTheStack(cell: CascadeCell, ...runs: Run[]): this {
    this.stacks.push({ cell, runs });
    return this;
  }

  givenTheGoalSize(chips: number): this {
    this.clearAt = chips;
    return this;
  }

  // WHEN
  whenTheCascadeResolvesFrom(cell: CascadeCell): this {
    const board = SortBoardMother.aBoard(this.stacks);
    this.before = board.shape.coords.map((coord) => ({
      coord,
      stack: board.cellAt(coord) ?? null,
    }));
    this.resolved = this.resolve(board, cell);
    return this;
  }

  /** Two copies of the same board resolve from the same cell. */
  whenTheSameCascadeResolvesTwice(cell: CascadeCell): this {
    this.twice = [
      this.resolve(SortBoardMother.aBoard(this.stacks), cell),
      this.resolve(SortBoardMother.aBoard(this.stacks), cell),
    ];
    return this;
  }

  // THEN
  thenTheStackIs(cell: CascadeCell, ...runs: Run[]): this {
    expect(this.result().board.cellAt(CASCADE_CELLS[cell])?.chips).toEqual(
      chipsOf(runs),
    );
    return this;
  }

  thenTheCellIsEmpty(cell: CascadeCell): this {
    expect(this.result().board.cellAt(CASCADE_CELLS[cell])).toBeUndefined();
    return this;
  }

  thenTheResolutionIs(transfers: number, goals: number, chips: number): this {
    expect(this.result().resolution).toEqual({
      transfers,
      goals,
      chipsCleared: chips,
    });
    return this;
  }

  thenTheTransfersAre(count: number): this {
    expect(this.result().resolution.transfers).toBe(count);
    return this;
  }

  thenTheGoalsAre(count: number): this {
    expect(this.result().resolution.goals).toBe(count);
    return this;
  }

  /** The events, in the order they happened. */
  thenTheEventsAre(...events: NamedEvent[]): this {
    expect(this.result().events).toEqual(events.map(toEvent));
    return this;
  }

  thenTheLastEventIs(event: NamedEvent): this {
    expect(this.result().events.at(-1)).toEqual(toEvent(event));
    return this;
  }

  thenThereIsOneMergeEventPerTransfer(): this {
    const { events, resolution } = this.result();
    expect(events.filter(({ type }) => type === 'StackMerged')).toHaveLength(
      resolution.transfers,
    );
    return this;
  }

  /** Both boards end the same, after the same events. */
  thenBothCascadesMatch(): this {
    const [first, second] = this.twice;
    if (first === undefined || second === undefined)
      throw new Error('SortCascadeTestAPI: the cascade did not run twice');
    expect(first.events).toEqual(second.events);
    expect(chipsByCell(first.board)).toEqual(chipsByCell(second.board));
    return this;
  }

  /** What `cell` shows in each frame of the replay: runs, or `null` if empty. */
  thenTheFramesOf(
    cell: CascadeCell,
    ...frames: (readonly Run[] | null)[]
  ): this {
    const key = CASCADE_CELLS[cell].key();
    expect(
      this.frames().map(
        (frame) =>
          frame.find(({ coord }) => coord.key() === key)?.stack?.chips ?? null,
      ),
    ).toEqual(frames.map((runs) => (runs === null ? null : chipsOf(runs))));
    return this;
  }

  /** The replay has one frame per event after the first, and ends on the board. */
  thenTheLastFrameIsTheBoard(): this {
    const frames = this.frames();
    const last = frames.at(-1) ?? [];
    expect(frames).toHaveLength(this.result().events.length + 1);
    expect(
      Object.fromEntries(
        last.map(({ coord, stack }) => [coord.key(), stack?.chips]),
      ),
    ).toEqual(chipsByCell(this.result().board));
    return this;
  }

  private resolve(
    board: Board<ColorStack, HexCoord>,
    cell: CascadeCell,
  ): Resolved {
    const { resolution, events } = resolveCascade(
      board,
      CASCADE_CELLS[cell],
      this.clearAt,
    );
    return { board, resolution, events };
  }

  private frames() {
    return cascadeFrames(this.before, null, this.result().events);
  }

  private result(): Resolved {
    if (this.resolved === null)
      throw new Error('SortCascadeTestAPI: no cascade was resolved');
    return this.resolved;
  }
}

function toEvent(event: NamedEvent): SortEvent<HexCoord> {
  return event.type === 'StackMerged'
    ? {
        type: 'StackMerged',
        from: CASCADE_CELLS[event.from],
        to: CASCADE_CELLS[event.to],
        color: COLOUR_INDEX[event.color],
        count: event.count,
      }
    : {
        type: 'GoalCompleted',
        at: CASCADE_CELLS[event.at],
        color: COLOUR_INDEX[event.color],
        chips: event.chips,
      };
}

/** The chips on every cell of the board, by key; `undefined` when empty. */
function chipsByCell(board: Board<ColorStack, HexCoord>) {
  return Object.fromEntries(
    board.shape.coords.map((coord) => [
      coord.key(),
      board.cellAt(coord)?.chips,
    ]),
  );
}
