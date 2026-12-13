import type { Board } from '../../engine/board/board';
import type { IMergeable } from '../../engine/board/mergeable';
import type {
  DomainEvent,
  GameOutcome,
} from '../../engine/events/domain-event';
import type { Resolved } from '../../engine/game/base-game-rules';
import {
  SourcedGameRules,
  type SourcedState,
} from '../../engine/game/sourced-game-rules';
import type { ICoord } from '../../engine/geometry/coord';
import type {
  IRandomSource,
  WeightedEntry,
} from '../../engine/random/random-source';
import type { IScoringPolicy } from '../../engine/scoring/scoring-policy';
import { DEFAULT_MERGE_RULES } from './merge-rules-config';
import {
  mergeTiles,
  type MergeResolution,
  type TileMerged,
  type TileMoved,
} from './merge-tiles';
import { slideTiles, type SlideMove } from './slide-tiles';
import {
  spawnTile,
  validateSpawnWeights,
  type TileSpawned,
} from './spawn-tile';

/** Default tile value that triggers `TargetReached` in Hexa Merge (RN-30). */
export const DEFAULT_MERGE_TARGET_TILE = DEFAULT_MERGE_RULES.targetTile;

/** Strategy: defines when a cell satisfies the session's target milestone (RN-30). */
export interface IMergeTargetSpec<TCell, TTarget> {
  readonly target: TTarget;
  readonly isReached: (cell: TCell) => boolean;
}

/** Observer event (RF-06, RN-30, D-22): the target was reached; play continues. */
export interface TargetReached<TTarget = number> extends DomainEvent {
  readonly type: 'TargetReached';
  readonly target: TTarget;
}

/** State of a merge game: score, move count, target flag and random snapshot. */
export interface MergeState extends SourcedState<IRandomSource> {
  /** Whether the target has already been reached in this session (RN-30). */
  readonly targetReached: boolean;
}

/** Domain events emitted by merge rules during a move (RF-06). */
export type MergeEvent<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
  TTarget = number,
> =
  | TileMoved<TCoord, TCell>
  | TileMerged<TCoord, TCell>
  | TileSpawned<TCoord, TCell>
  | TargetReached<TTarget>;

/**
 * Whether at least one direction can still change `board` (RN-30).
 *
 * A move can change the board if and only if some occupied cell has an
 * in-board neighbour that is empty (slide) or holds a mergeable tile (merge).
 * Uses only the board geometry (RNF-14) and `IMergeable.canMergeWith`,
 * short-circuiting on the first valid move.
 */
export function hasValidMove<
  TCell extends IMergeable<TCell>,
  TCoord extends ICoord,
>(board: Board<TCell, TCoord>): boolean {
  for (const cell of board.shape.coords) {
    const tile = board.cellAt(cell);
    if (tile === undefined) {
      continue;
    }
    for (const direction of board.geometry.directions) {
      const neighbour = board.geometry.neighbour(cell, direction);
      if (!board.contains(neighbour)) {
        continue;
      }
      const neighbourTile = board.cellAt(neighbour);
      if (neighbourTile === undefined || tile.canMergeWith(neighbourTile)) {
        return true;
      }
    }
  }
  return false;
}

export type MergeRejectionReason = 'invalid-direction' | 'no-tiles-moved';

/**
 * Template Method + Memento (`SourcedGameRules`): slide tiles in one of the
 * board geometry's directions (RN-26, RN-28), merge compatible tiles that
 * collide (RN-27), spawn a new tile on a random empty cell (RN-28), emit
 * `TargetReached` once when `targetSpec.isReached` holds (RN-30, D-22), and
 * end the game as a defeat when no move can change the board (RN-30).
 *
 * Generic over both the coordinate (`TCoord extends ICoord`, RNF-14) and the
 * cell value (`TCell extends IMergeable<TCell>`): only `merge-game.ts` chooses
 * `HexCoord` and `Tile`.
 */
export class MergeRules<
  TCoord extends ICoord,
  TCell extends IMergeable<TCell>,
  TTarget = number,
> extends SourcedGameRules<
  TCell,
  TCoord,
  SlideMove,
  MergeState,
  MergeResolution<TCoord, TCell>,
  IRandomSource,
  MergeEvent<TCoord, TCell, TTarget>,
  MergeRejectionReason
> {
  private readonly spawnWeights: readonly WeightedEntry<TCell>[];
  private readonly targetSpec: IMergeTargetSpec<TCell, TTarget>;

  constructor(
    scoring: IScoringPolicy<MergeResolution<TCoord, TCell>>,
    spawnWeights: readonly WeightedEntry<TCell>[],
    targetSpec: IMergeTargetSpec<TCell, TTarget>,
  ) {
    super(scoring);
    this.spawnWeights = validateSpawnWeights(spawnWeights);
    this.targetSpec = targetSpec;
  }

  protected validate(
    board: Board<TCell, TCoord>,
    _state: MergeState,
    move: SlideMove,
  ): MergeRejectionReason | null {
    if (!board.geometry.directions.includes(move.direction)) {
      return 'invalid-direction';
    }
    const preview = board.clone();
    const moved = slideTiles(preview, move.direction);
    const merges = mergeTiles(preview, move.direction);
    if (!moved && merges.length === 0) {
      return 'no-tiles-moved';
    }
    return null;
  }

  protected apply(): void {
    // Nothing to do here: `mergeTiles` slides and merges each line in one
    // pass, and it needs the board as the player left it to report where
    // every tile starts (`TileMoved`). `validate` still uses `slideTiles`.
  }

  protected resolveWith(
    board: Board<TCell, TCoord>,
    state: MergeState,
    move: SlideMove,
    source: IRandomSource,
  ): Resolved<
    MergeState,
    MergeResolution<TCoord, TCell>,
    MergeEvent<TCoord, TCell, TTarget>
  > {
    const events: MergeEvent<TCoord, TCell, TTarget>[] = [];
    const merges = mergeTiles(board, move.direction, (from, to, tile) =>
      events.push({ type: 'TileMoved', from, to, tile }),
    );
    const spawned = spawnTile(board, source, this.spawnWeights);
    merges.forEach(({ cell, tile }) =>
      events.push({ type: 'TileMerged', cell, tile }),
    );
    if (spawned !== null) {
      events.push(spawned);
    }
    const reachedNow =
      !state.targetReached &&
      (merges.some((merge) => this.targetSpec.isReached(merge.tile)) ||
        (spawned !== null && this.targetSpec.isReached(spawned.tile)));
    if (reachedNow) {
      events.push({ type: 'TargetReached', target: this.targetSpec.target });
    }
    return {
      state: reachedNow ? { ...state, targetReached: true } : state,
      resolution: { merges },
      events,
    };
  }

  /**
   * RN-30 & D-22: reaching the target emits `TargetReached` and keeps
   * the session in `PlayingState`; only running out of moves ends the game.
   */
  protected evaluateEnd(board: Board<TCell, TCoord>): GameOutcome | null {
    return hasValidMove(board) ? null : 'defeat';
  }
}
