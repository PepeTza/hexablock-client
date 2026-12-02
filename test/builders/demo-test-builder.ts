import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import {
  type DemoCellView,
  DemoReplay,
  type DemoScript,
  type IDemoPlayer,
} from '@adapters/presentation/demo/demo-replay';
import { HexCoord } from '@domain/engine/hex/hex-coord';

import {
  aPaintSession,
  PAINT_CELLS,
  type PaintMove,
} from './game-session-test-builder';

/** Renderer of the paint test variant: painted cells are black. */
const PAINT_RENDERER: ICellRenderer<'paint'> = {
  look: (cell) => ({
    color: cell === undefined ? 'white' : 'black',
    label: null,
  }),
};

/** A paint move on the cell at `q` of `PAINT_CELLS`' row. */
export const paintAt = (q: number): PaintMove => ({
  cell: new HexCoord(q, 0),
});

/**
 * A demo of the paint test variant (Object Mother), replayed on a real
 * `GameEngine`: `moves` default to painting the board west to east.
 */
export function aPaintDemo(
  moves: readonly PaintMove[] = PAINT_CELLS.map((cell) => ({ cell })),
): IDemoPlayer {
  const script: DemoScript<PaintMove> = { seed: 7, moves };
  return new DemoReplay(
    () => aPaintSession(),
    script,
    PAINT_RENDERER,
    new HexBoardProjection({ x: 0, y: 0 }, 1),
  );
}

/** The colours of a frame, cell by cell: what a test compares. */
export function colorsOf(frame: readonly DemoCellView[]): string[] {
  return frame.map(({ look }) => look.color);
}

/**
 * Plays a whole demo from a fresh player and records every frame, the
 * first one included, and what each step did.
 */
export function playThrough(player: IDemoPlayer): {
  readonly frames: readonly (readonly DemoCellView[])[];
  readonly steps: readonly string[];
} {
  const frames = [player.frame];
  const steps: string[] = [];
  for (let move = 0; move < player.length; move += 1) {
    steps.push(player.step());
    frames.push(player.frame);
  }
  return { frames, steps };
}
