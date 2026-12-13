import type { Board } from '../../engine/board/board';
import type { IMergeable } from '../../engine/board/mergeable';
import type { DomainEvent } from '../../engine/events/domain-event';
import type { ICoord } from '../../engine/geometry/coord';
import type { Direction } from '../../engine/geometry/direction';
import { raysInDirection } from './slide-tiles';

/** One merge of a move: the cell of the new tile and the resulting merged tile. */
export interface MergedTile<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> {
  readonly cell: TCoord;
  readonly tile: TCell;
}

/** What a merge move resolved, for the scoring policy (RN-29). */
export interface MergeResolution<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> {
  readonly merges: readonly MergedTile<TCoord, TCell>[];
}

/** Observer event (RF-06): two compatible tiles merged into `tile` at `cell`. */
export interface TileMerged<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> extends DomainEvent {
  readonly type: 'TileMerged';
  readonly cell: TCoord;
  readonly tile: TCell;
}

/**
 * Observer event: where `tile` (its value before merging) went in a slide.
 * Emitted for every tile on the board, also when `from` equals `to`, so the
 * UI can draw the whole board while it animates the move.
 */
export interface TileMoved<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> extends DomainEvent {
  readonly type: 'TileMoved';
  readonly from: TCoord;
  readonly to: TCoord;
  readonly tile: TCell;
}

/** Where one tile went in a slide: `tile` is its value before merging. */
export interface TileTravel<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> {
  readonly from: TCoord;
  readonly to: TCoord;
  readonly tile: TCell;
}

/** What `mergeTiles` did: the merges and where every tile went. */
export interface MergedLines<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
> {
  readonly merges: readonly MergedTile<TCoord, TCell>[];
  readonly travels: readonly TileTravel<TCoord, TCell>[];
}

/**
 * Merges compatible tiles that collide along `direction` (RN-27) and packs
 * every line against the target edge, returning the merges with the cell
 * where each new tile ends and where every tile travelled, also the tiles
 * that stay where they are.
 *
 * Each line is walked from the target edge backwards, so the tiles closest
 * to that edge merge first, and both tiles of a merge are consumed, so a
 * tile never merges twice in the same move. This rule follows Gabriele
 * Cirulli's 2048 (https://github.com/gabrielecirulli/2048, MIT); the code is
 * our own.
 */
export function mergeTiles<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
>(
  board: Board<TCell, TCoord>,
  direction: Direction,
): MergedLines<TCoord, TCell> {
  const merges: MergedTile<TCoord, TCell>[] = [];
  const travels: TileTravel<TCoord, TCell>[] = [];
  for (const ray of raysInDirection(board, direction)) {
    mergeRay(board, ray, merges, travels);
  }
  return { merges, travels };
}

/** Rebuilds one line, index 0 at the target edge, with its merges applied. */
function mergeRay<TCoord extends ICoord, TCell extends IMergeable<TCell>>(
  board: Board<TCell, TCoord>,
  ray: readonly TCoord[],
  merges: MergedTile<TCoord, TCell>[],
  travels: TileTravel<TCoord, TCell>[],
): void {
  const tiles: { from: TCoord; tile: TCell }[] = [];
  for (const cell of ray) {
    const tile = board.cellAt(cell);
    if (tile !== undefined) {
      tiles.push({ from: cell, tile });
      board.remove(cell);
    }
  }

  let index = 0;
  for (const cell of ray) {
    const front = tiles[index];
    if (front === undefined) {
      break;
    }
    const behind = tiles[index + 1];
    if (behind !== undefined && front.tile.canMergeWith(behind.tile)) {
      const merged = front.tile.mergeWith(behind.tile);
      board.place(cell, merged);
      merges.push({ cell, tile: merged });
      travels.push({ from: front.from, to: cell, tile: front.tile });
      travels.push({ from: behind.from, to: cell, tile: behind.tile });
      index += 2;
    } else {
      board.place(cell, front.tile);
      travels.push({ from: front.from, to: cell, tile: front.tile });
      index += 1;
    }
  }
}
