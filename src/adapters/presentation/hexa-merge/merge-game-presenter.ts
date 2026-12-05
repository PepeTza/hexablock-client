import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameEngine } from '@domain/engine/game/game-engine';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { Direction } from '@domain/engine/geometry/direction';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  quitReason,
  type FinishedGameSummary,
  type FinishReason,
} from '@domain/progress/progress-model';
import type {
  MergeEvent,
  MergeRejectionReason,
  MergeState,
} from '@domain/variants/hexa-merge/merge-rules';
import type { SlideMove } from '@domain/variants/hexa-merge/slide-tiles';
import type { Tile } from '@domain/variants/hexa-merge/tile';

import { GameSessionControls } from '../game-session/game-session-controls';

export type MergeGameSession<TCoord extends ICoord> = GameEngine<
  Tile,
  TCoord,
  SlideMove,
  MergeState,
  MergeEvent<TCoord, Tile>,
  MergeRejectionReason
>;

/** Read-only cell snapshot rendered by the Hexa Merge view. */
export interface MergeBoardCellView<TCoord extends ICoord> {
  readonly coord: TCoord;
  readonly value: number | null;
}

/** Read-only view model rendered by `MergeGameScreen`. */
export interface MergeGameViewModel<TCoord extends ICoord> {
  readonly board: readonly MergeBoardCellView<TCoord>[];
  readonly score: number;
  readonly moveCount: number;
  readonly targetReached: boolean;
  readonly canUndo: boolean;
  readonly isOver: boolean;
  readonly seed: number | null;
}

/** Presenter: exposes Hexa Merge board and session actions independently of board geometry. */
export class MergeGamePresenter<TCoord extends ICoord = HexCoord> {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly playClock: PlayClock;
  private result: Promise<Either<Error, FinishGameOutput>> | null = null;

  constructor(
    private readonly game: MergeGameSession<TCoord>,
    private readonly finishGame: AsyncCommandService<
      FinishedGameSummary,
      FinishGameOutput
    >,
    clock: IClock,
  ) {
    this.playClock = new PlayClock(game, clock);
    this.controls = new GameSessionControls(game, () =>
      this.finish(this.summary(quitReason(game))),
    );
  }

  get view(): MergeGameViewModel<TCoord> {
    const { board, state, canUndo, outcome, seed } = this.game;
    return {
      board: board.shape.coords.map((coord) => ({
        coord,
        value: board.cellAt(coord)?.value ?? null,
      })),
      score: state.score,
      moveCount: state.moveCount,
      targetReached: state.targetReached,
      canUndo,
      isOver: outcome !== null,
      seed,
    };
  }

  slide(direction: Direction): boolean {
    const result = this.game.applyMove({ direction });
    if (result.kind !== 'applied') return false;
    this.game.resolutionDone();
    return true;
  }

  undo(): boolean {
    return this.game.undo();
  }

  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null {
    const reason = this.game.outcome;
    if (reason === null) return null;
    return this.finish(this.summary(reason));
  }

  /** Runs CU-07 once, whether the game ended or the player quit. */
  private finish(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    this.result ??= this.finishGame.execute(summary);
    return this.result;
  }

  private summary(reason: FinishReason): FinishedGameSummary {
    return {
      gameId: 'hexa-merge',
      levelId: null,
      reason,
      score: this.game.state.score,
      moveCount: this.game.state.moveCount,
      durationMs: this.playClock.elapsedMs,
      seed: this.game.seed,
    };
  }
}
