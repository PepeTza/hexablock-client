import type { DomainEvent } from '../../engine/events/domain-event';
import type { ICoord } from '../../engine/geometry/coord';
import type { ColorStack } from './color-stack';
import type { SortEvent } from './resolve-cascade';

/** One cell of the board in a frame: its stack, or `null` when empty. */
export interface SortCell<TCoord extends ICoord> {
  readonly coord: TCoord;
  readonly stack: ColorStack | null;
}

/** The stack the player placed and where. */
export interface SortPlacement<TCoord extends ICoord> {
  readonly cell: TCoord;
  readonly stack: ColorStack;
}

/**
 * `true` for the events `resolveCascade` emits. The engine hands listeners
 * plain `DomainEvent`s; in a Hexa Sort session these two types only come
 * from `resolveCascade`, so their cells are the session's `TCoord`.
 */
export function isSortEvent<TCoord extends ICoord>(
  event: DomainEvent,
): event is SortEvent<TCoord> {
  return event.type === 'StackMerged' || event.type === 'GoalCompleted';
}

/**
 * The boards a screen shows while a placement resolves (RN-06): the board
 * with the placed stack, then the board after each cascade event, in order.
 * It replays what `resolveCascade` already decided, with the same
 * `ColorStack` operations, so it holds no rule of its own: the last frame
 * is the board the engine kept. Generic over the coordinate.
 */
export function cascadeFrames<TCoord extends ICoord>(
  cells: readonly SortCell<TCoord>[],
  placement: SortPlacement<TCoord> | null,
  events: readonly SortEvent<TCoord>[],
): SortCell<TCoord>[][] {
  const board = new Map(cells.map((cell) => [cell.coord.key(), cell]));
  const set = (coord: TCoord, stack: ColorStack | null): void => {
    board.set(coord.key(), { coord, stack });
  };
  const stackOn = (coord: TCoord): ColorStack => {
    const stack = board.get(coord.key())?.stack;
    if (stack === null || stack === undefined) {
      throw new Error(`No stack on ${coord.key()} to replay the cascade`);
    }
    return stack;
  };

  if (placement !== null) {
    set(placement.cell, placement.stack);
  }
  const frames = [[...board.values()]];
  for (const event of events) {
    switch (event.type) {
      case 'StackMerged':
        // The source moves its whole top run (RN-21), as `resolveCascade` does.
        set(event.to, stackOn(event.to).plusRun(event.color, event.count));
        set(event.from, stackOn(event.from).withoutTopRun());
        break;
      case 'GoalCompleted':
        set(event.at, null);
        break;
    }
    frames.push([...board.values()]);
  }
  return frames;
}
