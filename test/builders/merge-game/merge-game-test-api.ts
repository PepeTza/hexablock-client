import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { MoveResult } from '@domain/engine/game/session-states';
import { Direction } from '@domain/engine/geometry/direction';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexDirection } from '@domain/engine/hex/hex-geometry';

import {
  DEFAULT_BOARD_RADIUS,
  DEFAULT_SEED,
  type MergeGame,
  type MergeGameOverrides,
  MergeGameMother,
  type SpawnEntry,
  type TileAt,
} from './merge-game-mother';

export type SlideDirection = keyof typeof HexDirection;

type GameKind = 'aMergeGame' | 'oneMoveFromDefeat';
type EarlierAction =
  | { readonly kind: 'slide'; readonly direction: SlideDirection }
  | { readonly kind: 'undo' };
type Cell = { readonly q: number; readonly r: number; readonly value: number };
type Snapshot = {
  readonly cells: readonly Cell[];
  readonly score: number;
  readonly targetReached: boolean;
};

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: playing Hexa Merge (RN-29 to RN-31, RN-44). `given` only
 * records the configuration and earlier actions; `when` asks the Mother for
 * the game, replays the earlier actions and runs one action, recording the
 * events it raises; `then` holds the assertions.
 */
export class MergeGameTestAPI {
  private gameKind: GameKind = 'aMergeGame';
  private readonly data: {
    -readonly [K in keyof MergeGameOverrides]: MergeGameOverrides[K];
  } = {};
  private readonly earlier: EarlierAction[] = [];

  private game: MergeGame | null = null;
  private twin: MergeGame | null = null;
  private startError: unknown = null;
  private moveResult: MoveResult | null = null;
  private actionAccepted: boolean | null = null;
  private beforeUndo: Snapshot | null = null;
  private withoutEarlierActions: readonly Cell[] = [];
  private readonly earlierSpawnValues: number[] = [];
  private readonly events: DomainEvent[] = [];

  // GIVEN
  givenTheSeed(seed: number): this {
    this.data.seed = seed;
    return this;
  }

  givenABoardOfRadius(radius: number): this {
    this.data.boardRadius = radius;
    return this;
  }

  givenTheTiles(tiles: readonly TileAt[]): this {
    this.data.tiles = [...(this.data.tiles ?? []), ...tiles];
    return this;
  }

  givenATileAt(q: number, r: number, value: number): this {
    return this.givenTheTiles([[q, r, value]]);
  }

  givenTheNextTileIs(value: number): this {
    return this.givenTheSpawnPool([[value, 1]]);
  }

  givenTheSpawnPool(entries: readonly SpawnEntry[]): this {
    this.data.spawnPool = entries;
    return this;
  }

  givenAStartingTileCountOf(count: number): this {
    this.data.startingTileCount = count;
    return this;
  }

  givenTheTargetTile(value: number): this {
    this.data.targetTile = value;
    return this;
  }

  givenAnUndoAllowanceOf(allowance: number): this {
    this.data.undoAllowance = allowance;
    return this;
  }

  givenTheGameIsOneMoveFromDefeat(): this {
    this.gameKind = 'oneMoveFromDefeat';
    return this;
  }

  givenTheyAlreadySlid(direction: SlideDirection): this {
    this.earlier.push({ kind: 'slide', direction });
    return this;
  }

  givenTheyAlreadyUndid(): this {
    this.earlier.push({ kind: 'undo' });
    return this;
  }

  // WHEN
  whenTheGameStarts(): this {
    try {
      this.game = this.newGame();
    } catch (error) {
      this.startError = error;
    }
    return this;
  }

  whenTwoGamesStartWithTheSameSeed(): this {
    this.game = this.newGame();
    this.twin = this.newGame();
    return this;
  }

  whenSliding(direction: SlideDirection): this {
    return this.whenSlidingTowards(HexDirection[direction]);
  }

  whenSlidingInADirectionOutsideTheBoard(): this {
    return this.whenSlidingTowards(new Direction('UP'));
  }

  whenUndoing(): this {
    const game = this.play();
    this.actionAccepted = game.undo();
    return this;
  }

  whenRedoing(): this {
    const game = this.play();
    this.actionAccepted = game.redo();
    return this;
  }

  /** Undoes the last earlier slide and plays it again from the restored state. */
  whenTheLastSlideIsUndoneAndPlayedAgain(): this {
    const game = this.play();
    this.beforeUndo = snapshotOf(game);
    const last = [...this.earlier]
      .reverse()
      .find((action) => action.kind === 'slide');
    if (last?.kind !== 'slide')
      throw new Error('MergeGameTestAPI: no earlier slide to undo');
    this.actionAccepted = game.undo();
    this.slide(game, HexDirection[last.direction]);
    return this;
  }

  // THEN: starting
  thenTheBoardHasCells(count: number): this {
    expect(this.started().board.shape.coords).toHaveLength(count);
    return this;
  }

  thenTheBoardHoldsTiles(count: number): this {
    expect(cellsOf(this.started())).toHaveLength(count);
    return this;
  }

  thenTheStartingTilesAreAwayFromTheBorder(): this {
    const radius = this.data.boardRadius ?? DEFAULT_BOARD_RADIUS;
    for (const { q, r } of cellsOf(this.started())) {
      expect(Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r))).toBeLessThan(
        radius,
      );
    }
    return this;
  }

  thenBothGamesStartTheSame(): this {
    expect(this.twin).not.toBeNull();
    expect(cellsOf(this.started())).toEqual(
      this.twin === null ? [] : cellsOf(this.twin),
    );
    return this;
  }

  thenTheGameKeepsItsSeed(): this {
    expect(this.started().seed).toBe(this.data.seed ?? DEFAULT_SEED);
    return this;
  }

  thenTheStartIsRefusedWith(errorType: ErrorType): this {
    expect(this.game).toBeNull();
    expect(this.startError).toBeInstanceOf(errorType);
    return this;
  }

  // THEN: sliding
  thenTheSlideIsApplied(): this {
    expect(this.moveResult?.kind).toBe('applied');
    return this;
  }

  thenTheSlideIsRejectedAsNoTileMoved(): this {
    expect(this.moveResult).toEqual({
      kind: 'rejected',
      reason: 'no-tiles-moved',
    });
    return this;
  }

  thenTheSlideIsRejectedAsAnInvalidDirection(): this {
    expect(this.moveResult).toEqual({
      kind: 'rejected',
      reason: 'invalid-direction',
    });
    return this;
  }

  thenTheTileAtIs(q: number, r: number, value: number): this {
    expect(this.started().board.cellAt(new HexCoord(q, r))?.value).toBe(value);
    return this;
  }

  /** The rejected earlier slide spawned nothing and used no randomness. */
  thenTheBoardIsAsIfTheRejectedSlideNeverHappened(): this {
    expect(cellsOf(this.started())).toEqual(this.withoutEarlierActions);
    return this;
  }

  // THEN: merging and scoring
  thenTheScoreIs(score: number): this {
    expect(this.started().state.score).toBe(score);
    return this;
  }

  thenTilesMergedTimes(count: number): this {
    expect(this.eventsOfType('TileMerged')).toHaveLength(count);
    return this;
  }

  thenOneTileSpawns(): this {
    expect(this.eventsOfType('TileSpawned')).toHaveLength(1);
    return this;
  }

  // THEN: target and end of game
  thenTheTargetIsAnnounced(): this {
    expect(this.eventsOfType('TargetReached')).toHaveLength(1);
    return this;
  }

  thenTheTargetIsNotAnnounced(): this {
    expect(this.eventsOfType('TargetReached')).toHaveLength(0);
    return this;
  }

  thenTheTargetIsMarkedReached(): this {
    expect(this.started().state.targetReached).toBe(true);
    return this;
  }

  thenTheGameIsStillPlaying(): this {
    expect(this.started().status).toBe('playing');
    expect(this.started().outcome).toBeNull();
    return this;
  }

  thenTheGameIsLost(): this {
    expect(this.started().status).toBe('finished');
    expect(this.started().outcome).toBe('defeat');
    return this;
  }

  // THEN: undo and redo
  thenTheUndoIsAccepted(): this {
    expect(this.actionAccepted).toBe(true);
    return this;
  }

  thenTheUndoIsRefused(): this {
    expect(this.actionAccepted).toBe(false);
    return this;
  }

  thenTheRedoIsRefused(): this {
    return this.thenTheUndoIsRefused();
  }

  /** Board, score and target flag are as before the undo; the spawn too. */
  thenTheBoardMatchesTheFirstTime(): this {
    expect(this.actionAccepted).toBe(true);
    expect(snapshotOf(this.started())).toEqual(this.beforeUndo);
    return this;
  }

  /** Earlier slides drew distinct tile values, proving the random state advanced. */
  thenEarlierSlidesSpawnedDifferentValues(): this {
    expect(this.earlierSpawnValues.length).toBeGreaterThan(1);
    expect(new Set(this.earlierSpawnValues).size).toBeGreaterThan(1);
    return this;
  }

  /**
   * Plays the slide; also plays it on a fresh game without the earlier
   * actions, the control for a rejected earlier slide.
   */
  private whenSlidingTowards(direction: Direction): this {
    const game = this.play();
    this.moveResult = this.slide(game, direction);
    const control = this.newGame();
    this.slide(control, direction);
    this.withoutEarlierActions = cellsOf(control);
    return this;
  }

  /** Starts the game, replays the earlier actions, then records events. */
  private play(): MergeGame {
    const game = this.newGame();
    let recording = false;
    game.subscribe((event) => {
      if (recording) {
        this.events.push(event);
      } else if (event.type === 'TileSpawned') {
        this.earlierSpawnValues.push(event.tile.value);
      }
    });
    for (const action of this.earlier) {
      if (action.kind === 'slide')
        this.slide(game, HexDirection[action.direction]);
      else if (!game.undo())
        throw new Error('MergeGameTestAPI: an earlier undo was refused');
    }
    recording = true;
    this.game = game;
    return game;
  }

  private slide(game: MergeGame, direction: Direction): MoveResult {
    const result = game.applyMove({ direction });
    if (result.kind === 'applied') game.resolutionDone();
    return result;
  }

  private newGame(): MergeGame {
    return MergeGameMother[this.gameKind](this.data);
  }

  private eventsOfType(type: string): readonly DomainEvent[] {
    return this.events.filter((event) => event.type === type);
  }

  private started(): MergeGame {
    if (this.game === null)
      throw new Error('MergeGameTestAPI: the game did not start');
    return this.game;
  }
}

function snapshotOf(game: MergeGame): Snapshot {
  return {
    cells: cellsOf(game),
    score: game.state.score,
    targetReached: game.state.targetReached,
  };
}

function cellsOf(game: MergeGame): readonly Cell[] {
  const cells: Cell[] = [];
  for (const coord of game.board.shape.coords) {
    const tile = game.board.cellAt(coord);
    if (tile !== undefined)
      cells.push({ q: coord.q, r: coord.r, value: tile.value });
  }
  return cells;
}
