import type { Board } from '../../engine/board/board';
import type { DomainEvent } from '../../engine/events/domain-event';
import type { GameState } from '../../engine/game/game-state';
import type { ICoord } from '../../engine/geometry/coord';
import type { LinesResolution } from './lines-scoring-policy';

export interface LinesState extends GameState {
  readonly streak: number;
}

export interface LineCleared<TCoord extends ICoord> extends DomainEvent {
  readonly type: 'LineCleared';
  readonly linesCleared: number;
  readonly cells: readonly TCoord[];
}

/**
 * What one placement resolved, for the presenter: `combo` is the lines
 * cleared by this move (RN-09) and `streak` the consecutive clearing moves
 * (RN-10). Emitted on every applied placement, with 0 and 0 when none cleared.
 */
export interface LinesResolved extends DomainEvent {
  readonly type: 'LinesResolved';
  readonly combo: number;
  readonly streak: number;
}

/** Every event the Lines rules emit. */
export type LinesEvent<TCoord extends ICoord> =
  LineCleared<TCoord> | LinesResolved;

/** Resolve an accepted placement on the engine's working board (RN-09). */
export function resolveLines<
  TCell extends NonNullable<unknown>,
  TCoord extends ICoord,
  TState extends LinesState,
>(board: Board<TCell, TCoord>, state: TState, cellsPlaced: number) {
  const cellsToClear = new Map<string, TCoord>();
  let linesCleared = 0;

  // Discover every complete line before removing cells from any of them.
  for (const axis of board.geometry.axes) {
    for (const line of board.lines(axis)) {
      if (line.every((cell) => !board.isEmpty(cell))) {
        linesCleared += 1;
        line.forEach((cell) => cellsToClear.set(cell.key(), cell));
      }
    }
  }

  const cells = [...cellsToClear.values()];
  cells.forEach((cell) => board.remove(cell));
  const streak = linesCleared === 0 ? 0 : state.streak + 1;
  const resolution: LinesResolution = { cellsPlaced, linesCleared, streak };
  const events: LinesEvent<TCoord>[] = [];
  if (linesCleared > 0) {
    events.push({ type: 'LineCleared', linesCleared, cells });
  }
  events.push({ type: 'LinesResolved', combo: linesCleared, streak });

  return { state: { ...state, streak }, resolution, events };
}
