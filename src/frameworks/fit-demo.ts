import type { LevelDefinition } from '@domain/content/level-definition';
import { BoardShape } from '@domain/engine/board/board-shape';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { loadHexPieceCatalog } from '@domain/engine/hex/hex-piece-catalog';
import { Piece } from '@domain/engine/pieces/piece';
import {
  startFitGame,
  type FitGameOptions,
} from '@domain/variants/hexa-fit/fit-game';

/** Temporary offline fixture until published levels can be loaded. */
export const FIT_DEMO_ID = 'fit-demo';

/** Bundled demo level entry so Level Selection can launch the Fit demo. */
export const FIT_DEMO_LEVEL: LevelDefinition = {
  id: FIT_DEMO_ID,
  gameId: 'hexa-fit',
  order: 1,
  schemaVersion: 1,
  publishedAt: '2026-11-24T00:00:00Z',
  spec: {
    figure: [
      { q: -1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ],
    pieces: ['p2-01', 'p1-01'],
    starThresholds: { twoStars: 650, threeStars: 800 },
  },
};

/** Starts the Hexa Fit demo board replayed on the main menu card (#118). */
export function createFitDemo(options?: FitGameOptions) {
  const catalog = loadHexPieceCatalog();
  const figure = BoardShape.of([
    new HexCoord(-1, 0),
    HexCoord.ORIGIN,
    new HexCoord(1, 0),
  ]);
  return startFitGame(
    figure,
    [Piece.of(catalog.get('p2-01')), Piece.of(catalog.get('p1-01'))],
    options,
  );
}
