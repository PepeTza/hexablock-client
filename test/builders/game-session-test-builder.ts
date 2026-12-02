import { Either } from '@application/common/either';
import type {
  AppActivity,
  IAppActivity,
} from '@application/ports/app-activity';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { Board } from '@domain/engine/board/board';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { GameOutcome } from '@domain/engine/events/domain-event';
import {
  BaseGameRules,
  type Resolved,
} from '@domain/engine/game/base-game-rules';
import { GameEngine } from '@domain/engine/game/game-engine';
import type { GameState } from '@domain/engine/game/game-state';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { IClock } from '@domain/engine/time/clock';
import type { FinishedGameSummary } from '@domain/progress/progress-model';

/**
 * Object Mother for game sessions (CU-06): a tiny test variant played on a
 * real `GameEngine`, a clock the test moves by hand, the app's activity and
 * a recording end of game. No test depends on one of the four variants.
 */

/** Paint one empty cell: one point per cell, won when every cell is painted. */
export interface PaintMove {
  readonly cell: HexCoord;
}

class PaintRules extends BaseGameRules<
  'paint',
  HexCoord,
  PaintMove,
  GameState,
  number
> {
  constructor() {
    super({ pointsFor: (cells) => cells });
  }

  protected validate(
    board: Board<'paint', HexCoord>,
    _: GameState,
    move: PaintMove,
  ) {
    return board.isEmpty(move.cell) ? null : 'the cell is painted';
  }

  protected apply(
    board: Board<'paint', HexCoord>,
    _: GameState,
    move: PaintMove,
  ) {
    board.place(move.cell, 'paint');
  }

  protected resolve(
    _: Board<'paint', HexCoord>,
    state: GameState,
  ): Resolved<GameState, number> {
    return { state, resolution: 1 };
  }

  protected evaluateEnd(board: Board<'paint', HexCoord>): GameOutcome | null {
    return board.shape.coords.every((cell) => !board.isEmpty(cell))
      ? 'victory'
      : null;
  }
}

export type PaintSession = GameEngine<'paint', HexCoord, PaintMove, GameState>;

/** The cells of a paint board, west to east. */
export const PAINT_CELLS = [
  HexCoord.ORIGIN,
  new HexCoord(1, 0),
  new HexCoord(2, 0),
] as const;

/** A paint game in progress on the first `cellCount` cells of `PAINT_CELLS`. */
export function aPaintSession(
  cellCount: number = PAINT_CELLS.length,
): PaintSession {
  const geometry = new HexGeometry();
  return GameEngine.start({
    board: new Board<'paint', HexCoord>(
      BoardShape.of(PAINT_CELLS.slice(0, cellCount)),
      geometry,
    ),
    state: { score: 0, moveCount: 0 },
    rules: new PaintRules(),
    seed: 7,
  });
}

/** Paints `cell` and shows the resolution at once, as most screens do. */
export function paint(session: PaintSession, cell: HexCoord): void {
  session.applyMove({ cell });
  session.resolutionDone();
}

/** Fake of `IClock`: a clock that only moves when the test says so. */
export class FakeClock implements IClock {
  private time = 1_000;

  readonly now = (): number => this.time;

  advance(ms: number): void {
    this.time += ms;
  }
}

/** Fake of `IAppActivity`: the test sends the app to the background and back. */
export class FakeAppActivity implements IAppActivity {
  private readonly listeners = new Set<(activity: AppActivity) => void>();

  subscribe(listener: (activity: AppActivity) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  goTo(activity: AppActivity): void {
    this.listeners.forEach((listener) => listener(activity));
  }

  get watchers(): number {
    return this.listeners.size;
  }
}

/** Records every game it is asked to finish (CU-07) and answers with success. */
export class RecordingFinishGame {
  readonly finished: FinishedGameSummary[] = [];

  execute(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    this.finished.push(summary);
    return Promise.resolve(
      Either.right({
        score: summary.score,
        seed: summary.seed,
        reason: summary.reason,
        isNewRecord: false,
        stars: null,
        unlockedLevelId: null,
        saveFailed: false,
      }),
    );
  }
}
