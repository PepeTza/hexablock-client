import { Board } from '../../engine/board/board';
import { BoardShape } from '../../engine/board/board-shape';
import { CommandHistory } from '../../engine/commands/command-history';
import type {
  EventListener,
  ListenerErrorHandler,
} from '../../engine/events/domain-event';
import { GameEngine } from '../../engine/game/game-engine';
import type { HexBoard } from '../../engine/hex/hex-board';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { HexGeometry } from '../../engine/hex/hex-geometry';
import type { WeightedEntry } from '../../engine/random/random-source';
import { SeededRandom } from '../../engine/random/seeded-random';
import { Snapshot } from '../../engine/state/snapshot';
import {
  summarizeHighScoreGame,
  summarizeHighScoreQuit,
  type HighScoreGame,
} from '../../progress/high-score-progress';
import type { FinishedGameSummary } from '../../progress/progress-model';
import { DEFAULT_MERGE_RULES } from './merge-rules-config';
import {
  DEFAULT_MERGE_TARGET_TILE,
  MergeRules,
  type IMergeTargetSpec,
  type MergeEvent,
  type MergeState,
  type MergeRejectionReason,
} from './merge-rules';
import { MergeScoringPolicy } from './merge-scoring-policy';
import type { SlideMove } from './slide-tiles';
import {
  DEFAULT_MERGE_INITIAL_TILE_COUNT,
  DEFAULT_MERGE_SPAWN_WEIGHTS,
  spawnInitialTiles,
  validateSpawnWeights,
} from './spawn-tile';
import { Tile } from './tile';

/**
 * The board radius used when the game options give none. The size is data
 * the game receives when it starts (RNF-01), loaded from `merge-rules.json`.
 */
export const DEFAULT_MERGE_BOARD_RADIUS = DEFAULT_MERGE_RULES.boardRadius;

/** Default undo steps allowed per applied move in Hexa Merge (RN-31). */
export const DEFAULT_MERGE_UNDO_ALLOWANCE = DEFAULT_MERGE_RULES.undoAllowance;

export type InitialMergeTile = readonly [HexCoord, Tile];

/** Parameter Object: what can be configured when a Hexa Merge game starts. */
export interface MergeGameOptions {
  readonly boardRadius?: number;
  readonly initialTileCount?: number;
  readonly spawnWeights?: readonly WeightedEntry<Tile>[];
  readonly targetTile?: number;
  readonly undoAllowance?: number;
  /** Explicit starting tiles for deterministic setups; skips random placement. */
  readonly initialTiles?: readonly InitialMergeTile[];
  readonly listeners?: readonly EventListener[];
  readonly onListenerError?: ListenerErrorHandler;
}

/** Builds the hexagonal board of the configured radius used by Hexa Merge. */
export function createMergeBoard(
  initialTiles: readonly InitialMergeTile[] = [],
  options: Pick<MergeGameOptions, 'boardRadius'> = {},
): HexBoard<Tile> {
  const geometry = new HexGeometry();
  const board = new Board<Tile, HexCoord>(
    BoardShape.ofRadius(
      geometry,
      options.boardRadius ?? DEFAULT_MERGE_BOARD_RADIUS,
    ),
    geometry,
  );
  for (const [coord, tile] of initialTiles) {
    board.place(coord, tile);
  }
  return board;
}

/** Target specification for Hexa Merge's numbered `Tile` cells (RN-30). */
export function tileTargetSpec(
  targetValue: number = DEFAULT_MERGE_TARGET_TILE,
): IMergeTargetSpec<Tile, number> {
  const target = new Tile(targetValue).value;
  return {
    target,
    isReached: (tile) => tile.value >= target,
  };
}

/**
 * Starts a seeded Hexa Merge session (RN-05, RN-28, RN-30, RN-44). When
 * `options.initialTiles` is omitted, places `initialTileCount` (default 2)
 * starting tiles on random non-border cells.
 */
export function startMergeGame(
  seed: number,
  options: MergeGameOptions = {},
): GameEngine<
  Tile,
  HexCoord,
  SlideMove,
  MergeState,
  MergeEvent<HexCoord, Tile>,
  MergeRejectionReason
> {
  const spawnWeights = validateSpawnWeights(
    options.spawnWeights ?? DEFAULT_MERGE_SPAWN_WEIGHTS,
  );
  const targetSpec = tileTargetSpec(
    options.targetTile ?? DEFAULT_MERGE_TARGET_TILE,
  );
  const random = new SeededRandom(seed);
  const board = createMergeBoard(options.initialTiles ?? [], options);
  if (options.initialTiles === undefined) {
    spawnInitialTiles(
      board,
      random,
      options.initialTileCount ?? DEFAULT_MERGE_INITIAL_TILE_COUNT,
      spawnWeights,
    );
  }
  const targetReached = board.shape.coords.some((cell) => {
    const tile = board.cellAt(cell);
    return tile !== undefined && targetSpec.isReached(tile);
  });
  const state: MergeState = {
    score: 0,
    moveCount: 0,
    targetReached,
    source: Snapshot.of(random),
  };
  const history = new CommandHistory<SlideMove>({
    allowancePerMove: options.undoAllowance ?? DEFAULT_MERGE_UNDO_ALLOWANCE,
    allowRedo: false,
  });
  return GameEngine.start({
    board,
    state,
    rules: new MergeRules<HexCoord, Tile>(
      new MergeScoringPolicy<HexCoord>(),
      spawnWeights,
      targetSpec,
    ),
    seed,
    history,
    listeners: options.listeners,
    onListenerError: options.onListenerError,
  });
}

/** Domain policy (CU-07): the summary of a Hexa Merge game that ended, or `null`. */
export function summarizeMergeGame(
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary | null {
  return summarizeHighScoreGame('hexa-merge', game, durationMs);
}

/** Domain policy (CU-06 A5): the summary of a Hexa Merge game quit from pause. */
export function summarizeMergeQuit(
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary {
  return summarizeHighScoreQuit('hexa-merge', game, durationMs);
}
