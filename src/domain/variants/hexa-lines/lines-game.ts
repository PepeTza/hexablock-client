import { Board } from '../../engine/board/board';
import { BoardShape } from '../../engine/board/board-shape';
import type {
  EventListener,
  ListenerErrorHandler,
} from '../../engine/events/domain-event';
import { GameEngine } from '../../engine/game/game-engine';
import {
  SourcedGameRules,
  type SourcedState,
} from '../../engine/game/sourced-game-rules';
import type { ICoord } from '../../engine/geometry/coord';
import type { HexCoord } from '../../engine/hex/hex-coord';
import { HexGeometry } from '../../engine/hex/hex-geometry';
import type { Piece } from '../../engine/pieces/piece';
import type { IPieceSource } from '../../engine/pieces/piece-source';
import { SeededRandom } from '../../engine/random/seeded-random';
import { Snapshot } from '../../engine/state/snapshot';
import {
  summarizeHighScoreGame,
  summarizeHighScoreQuit,
  type HighScoreGame,
} from '../../progress/high-score-progress';
import type { FinishedGameSummary } from '../../progress/progress-model';
import { createLinesPieceSource } from './lines-piece-source';
import {
  DEFAULT_LINES_BOARD_RADIUS,
  DEFAULT_LINES_CELL_POINTS,
  DEFAULT_LINES_LINE_POINTS,
  DEFAULT_LINES_STREAK_BONUS,
  DEFAULT_LINES_TRAY_SIZE,
} from './lines-rules-config';
import {
  LinesScoringPolicy,
  type LinesResolution,
} from './lines-scoring-policy';
import {
  resolveLines,
  type LinesEvent,
  type LinesState,
} from './resolve-lines';

/** Neutral domain cell marker: presentation decides how an occupied cell looks. */
export const FILLED_CELL = 'filled' as const;
export type LinesCell = typeof FILLED_CELL;

export interface LinesGameOptions {
  readonly listeners?: readonly EventListener[];
  readonly onListenerError?: ListenerErrorHandler;
  /** An explicit shape takes precedence over the default or supplied radius. */
  readonly boardShape?: BoardShape<HexCoord>;
  readonly boardRadius?: number;
  readonly traySize?: number;
  readonly cellPoints?: number;
  readonly linePoints?: number;
  readonly streakBonus?: number;
  readonly weights?: ReadonlyMap<string, number>;
}

export interface LinesGameState<TCoord extends ICoord = HexCoord>
  extends LinesState, SourcedState<IPieceSource<Piece<TCoord>>> {
  /** Consumed slots stay empty until the entire tray is replaced (RN-08). */
  readonly tray: readonly (Piece<TCoord> | null)[];
}

export interface PlacePieceMove<TCoord extends ICoord = HexCoord> {
  readonly slot: number;
  readonly anchor: TCoord;
}

export type LinesRejectionReason = 'empty-slot' | 'piece-does-not-fit';

/** Template Method: place the offered piece, resolve lines and consume its slot. */
export class LinesGameRules<
  TCoord extends ICoord = HexCoord,
> extends SourcedGameRules<
  LinesCell,
  TCoord,
  PlacePieceMove<TCoord>,
  LinesGameState<TCoord>,
  LinesResolution,
  IPieceSource<Piece<TCoord>>,
  LinesEvent<TCoord>,
  LinesRejectionReason
> {
  constructor(
    scoring: LinesScoringPolicy,
    private readonly traySize: number,
  ) {
    super(scoring);
  }

  protected validate(
    board: Board<LinesCell, TCoord>,
    state: LinesGameState<TCoord>,
    move: PlacePieceMove<TCoord>,
  ): LinesRejectionReason | null {
    const piece = state.tray[move.slot];
    if (piece == null) {
      return 'empty-slot';
    }
    return fitsAt(board, piece, move.anchor) ? null : 'piece-does-not-fit';
  }

  protected apply(
    board: Board<LinesCell, TCoord>,
    state: LinesGameState<TCoord>,
    move: PlacePieceMove<TCoord>,
  ): void {
    this.pieceFor(state, move)
      .cellsAt(move.anchor)
      .forEach((cell) => board.place(cell, FILLED_CELL));
  }

  protected resolveWith(
    board: Board<LinesCell, TCoord>,
    state: LinesGameState<TCoord>,
    move: PlacePieceMove<TCoord>,
    source: IPieceSource<Piece<TCoord>>,
  ) {
    const resolved = resolveLines(
      board,
      state,
      this.pieceFor(state, move).shape.size,
    );
    const remaining = state.tray.map((piece, slot) =>
      slot === move.slot ? null : piece,
    );
    const tray = remaining.every((piece) => piece === null)
      ? source.draw(this.traySize)
      : remaining;
    return { ...resolved, state: { ...resolved.state, tray } };
  }

  protected evaluateEnd(
    board: Board<LinesCell, TCoord>,
    state: LinesGameState<TCoord>,
  ): 'defeat' | null {
    const canPlay = state.tray.some(
      (piece) =>
        piece !== null &&
        board.shape.coords.some((anchor) => fitsAt(board, piece, anchor)),
    );
    return canPlay ? null : 'defeat';
  }

  private pieceFor(
    state: LinesGameState<TCoord>,
    move: PlacePieceMove<TCoord>,
  ): Piece<TCoord> {
    const piece = state.tray[move.slot];
    if (piece == null) {
      throw new Error('Validated Lines move must have a piece');
    }
    return piece;
  }
}

function fitsAt<TCoord extends ICoord>(
  board: Board<LinesCell, TCoord>,
  piece: Piece<TCoord>,
  anchor: TCoord,
): boolean {
  return piece
    .cellsAt(anchor)
    .every((cell) => board.contains(cell) && board.isEmpty(cell));
}

/** Start a Lines session with an empty board and the first seeded tray. */
export function createLinesGame(
  seed: number,
  {
    listeners,
    onListenerError,
    boardShape,
    boardRadius = DEFAULT_LINES_BOARD_RADIUS,
    traySize = DEFAULT_LINES_TRAY_SIZE,
    cellPoints = DEFAULT_LINES_CELL_POINTS,
    linePoints = DEFAULT_LINES_LINE_POINTS,
    streakBonus = DEFAULT_LINES_STREAK_BONUS,
    weights,
  }: LinesGameOptions = {},
) {
  if (!Number.isSafeInteger(traySize) || traySize < 1) {
    throw new RangeError('The Lines tray size must be a positive integer');
  }
  const geometry = new HexGeometry();
  const board = new Board<LinesCell, HexCoord>(
    boardShape ?? BoardShape.ofRadius(geometry, boardRadius),
    geometry,
  );
  const source: IPieceSource<Piece<HexCoord>> = createLinesPieceSource(
    new SeededRandom(seed),
    weights,
  );
  const state: LinesGameState = {
    moveCount: 0,
    score: 0,
    streak: 0,
    tray: source.draw(traySize),
    source: Snapshot.of(source),
  };
  return GameEngine.start({
    board,
    state,
    rules: new LinesGameRules(
      new LinesScoringPolicy(cellPoints, linePoints, streakBonus),
      traySize,
    ),
    seed,
    listeners,
    onListenerError,
  });
}

/** Domain policy (CU-07): the summary of a Hexa Lines game that ended, or `null`. */
export function summarizeLinesGame(
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary | null {
  return summarizeHighScoreGame('hexa-lines', game, durationMs);
}

/** Domain policy (CU-06 A5): the summary of a Hexa Lines game quit from pause. */
export function summarizeLinesQuit(
  game: HighScoreGame,
  durationMs: number,
): FinishedGameSummary {
  return summarizeHighScoreQuit('hexa-lines', game, durationMs);
}
