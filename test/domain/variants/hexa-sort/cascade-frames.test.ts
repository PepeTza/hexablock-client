import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  cascadeFrames,
  isSortEvent,
  type SortCell,
} from '@domain/variants/hexa-sort/cascade-frames';
import { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import {
  createHexSortGame,
  type HexSortSpec,
} from '@domain/variants/hexa-sort/hex-sort-game';
import type { SortEvent } from '@domain/variants/hexa-sort/resolve-cascade';

const TRAY = { colors: 4, minHeight: 2, maxHeight: 5, maxColorsPerStack: 2 };
const SPEC: HexSortSpec = { tray: TRAY, goalTarget: 99 };
const SEED = 7;

const CENTER = new HexCoord(0, 0);
const EAST = new HexCoord(1, 0);
const WEST = new HexCoord(-1, 0);

/** The chips on each cell of a frame, by key, `null` when empty. */
function chipsOf(
  frame: readonly SortCell<HexCoord>[],
): Record<string, readonly number[] | null> {
  return Object.fromEntries(
    frame.map(({ coord, stack }) => [coord.key(), stack?.chips ?? null]),
  );
}

describe('cascadeFrames', () => {
  it('should_end_on_the_final_board_when_the_events_are_replayed', () => {
    // Arrange: stacks of the tray's top colour on both sides of the centre,
    // so placing there starts a cascade.
    const tray = createHexSortGame(SEED, SPEC).state.tray;
    const game = createHexSortGame(SEED, {
      ...SPEC,
      initialStacks: [
        { cell: EAST, chips: [tray.top()] },
        { cell: WEST, chips: [(tray.top() + 1) % TRAY.colors, tray.top()] },
      ],
    });
    const before = game.board.shape.coords.map((coord) => ({
      coord,
      stack: game.board.cellAt(coord) ?? null,
    }));
    const events: SortEvent<HexCoord>[] = [];
    game.subscribe((event) => {
      if (isSortEvent<HexCoord>(event)) {
        events.push(event);
      }
    });

    // Act
    game.applyMove({ cell: CENTER });
    const frames = cascadeFrames(before, { cell: CENTER, stack: tray }, events);

    // Assert: one frame for the placement, then one per event, ending on
    // the board the engine kept.
    expect(events.length).toBeGreaterThan(0);
    expect(frames).toHaveLength(events.length + 1);
    const final = game.board.shape.coords.map((coord) => ({
      coord,
      stack: game.board.cellAt(coord) ?? null,
    }));
    expect(chipsOf(frames.at(-1) ?? [])).toEqual(chipsOf(final));
  });

  it('should_move_the_top_run_when_a_stack_merges', () => {
    // Arrange
    const cells = [
      { coord: EAST, stack: ColorStack.of([2, 1, 1]) },
      { coord: CENTER, stack: null },
    ];
    const events: SortEvent<HexCoord>[] = [
      { type: 'StackMerged', from: CENTER, to: EAST, color: 1, count: 2 },
    ];

    // Act
    const frames = cascadeFrames(
      cells,
      { cell: CENTER, stack: ColorStack.of([3, 1, 1]) },
      events,
    );

    // Assert
    expect(frames.map(chipsOf)).toEqual([
      { [EAST.key()]: [2, 1, 1], [CENTER.key()]: [3, 1, 1] },
      { [EAST.key()]: [2, 1, 1, 1, 1], [CENTER.key()]: [3] },
    ]);
  });

  it('should_clear_the_cell_when_a_goal_completes', () => {
    // Arrange
    const cells = [{ coord: EAST, stack: ColorStack.of([0, 0]) }];
    const events: SortEvent<HexCoord>[] = [
      { type: 'GoalCompleted', at: EAST, color: 0, chips: 2 },
    ];

    // Act
    const frames = cascadeFrames(cells, null, events);

    // Assert
    expect(frames.map(chipsOf)).toEqual([
      { [EAST.key()]: [0, 0] },
      { [EAST.key()]: null },
    ]);
  });
});
