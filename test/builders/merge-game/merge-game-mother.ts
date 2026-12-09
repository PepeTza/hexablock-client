import { HexCoord } from '@domain/engine/hex/hex-coord';
import { startMergeGame } from '@domain/variants/hexa-merge/merge-game';
import { Tile } from '@domain/variants/hexa-merge/tile';

/** A tile on the board, as `[q, r, value]`. */
export type TileAt = readonly [number, number, number];

/** A tile the game may spawn, as `[value, weight]`. */
export type SpawnEntry = readonly [number, number];

export interface MergeGameOverrides {
  readonly seed?: number;
  readonly boardRadius?: number;
  /** Explicit starting tiles; when absent the game places them at random. */
  readonly tiles?: readonly TileAt[];
  readonly startingTileCount?: number;
  readonly spawnPool?: readonly SpawnEntry[];
  readonly targetTile?: number;
  readonly undoAllowance?: number;
}

export type MergeGame = ReturnType<typeof startMergeGame>;

/** The neutral actor's seed and board; the Testing API reads them from here. */
export const DEFAULT_SEED = 42;
export const DEFAULT_BOARD_RADIUS = 2;

/**
 * Object Mother (test data): Hexa Merge game sessions, the aggregate of the
 * variant. `aMergeGame` is the neutral actor; `oneMoveFromDefeat` is a fixed
 * position. `build` is the only place that turns primitives into tiles and
 * coordinates and starts the session; the game's own rules refuse an invalid
 * configuration (RangeError), and `build` refuses test data that makes no
 * sense (two tiles on one cell).
 */
export class MergeGameMother {
  static aMergeGame(overrides: MergeGameOverrides = {}): MergeGame {
    return MergeGameMother.build({ seed: DEFAULT_SEED, ...overrides });
  }

  /**
   * A radius-1 board with only `(1, 0)` empty: sliding EAST shifts two tiles
   * and spawns 512 at `(-1, 0)`, leaving no valid move.
   */
  static oneMoveFromDefeat(overrides: MergeGameOverrides = {}): MergeGame {
    return MergeGameMother.build({
      seed: DEFAULT_SEED,
      boardRadius: 1,
      tiles: [
        [-1, 0, 128],
        [0, 0, 256],
        [0, -1, 4],
        [1, -1, 8],
        [-1, 1, 16],
        [0, 1, 32],
      ],
      spawnPool: [[512, 1]],
      ...overrides,
    });
  }

  private static build(data: MergeGameOverrides): MergeGame {
    const tiles = data.tiles;
    if (tiles !== undefined) {
      const cells = new Set(tiles.map(([q, r]) => `${q},${r}`));
      if (cells.size !== tiles.length) {
        throw new Error('MergeGameMother: refused two tiles on one cell');
      }
    }
    return startMergeGame(data.seed ?? DEFAULT_SEED, {
      boardRadius: data.boardRadius ?? DEFAULT_BOARD_RADIUS,
      initialTileCount: data.startingTileCount,
      targetTile: data.targetTile,
      undoAllowance: data.undoAllowance,
      spawnWeights: data.spawnPool?.map(([value, weight]) => ({
        item: new Tile(value),
        weight,
      })),
      initialTiles: tiles?.map(
        ([q, r, value]) => [new HexCoord(q, r), new Tile(value)] as const,
      ),
    });
  }
}
