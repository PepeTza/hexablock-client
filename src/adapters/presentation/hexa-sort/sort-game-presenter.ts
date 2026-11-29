import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameEngine } from '@domain/engine/game/game-engine';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import {
  cascadeFrames,
  isSortEvent,
  type SortCell,
} from '@domain/variants/hexa-sort/cascade-frames';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import type { SortEvent } from '@domain/variants/hexa-sort/resolve-cascade';
import {
  summarizeSortGame,
  type PlaceStackMove,
  type SortGameState,
} from '@domain/variants/hexa-sort/sort-game';

export type SortGameSession<TCoord extends ICoord> = GameEngine<
  ColorStack,
  TCoord,
  PlaceStackMove<TCoord>,
  SortGameState
>;

/** One cell as the screen draws it: its chips bottom to top, or `null`. */
export interface SortCellView<TCoord extends ICoord> {
  readonly coord: TCoord;
  readonly chips: readonly number[] | null;
}

/** One board the screen shows while a placement resolves (RN-06). */
export type SortFrameView<TCoord extends ICoord> =
  readonly SortCellView<TCoord>[];

/** Read-only view model rendered by `SortGameScreen`. */
export interface SortGameViewModel<TCoord extends ICoord> {
  readonly board: SortFrameView<TCoord>;
  /** The stack the player places next, bottom to top. */
  readonly tray: readonly number[];
  readonly goals: number;
  readonly goalTarget: number;
  readonly score: number;
  readonly moveCount: number;
  /** A placement is still being shown: the session ignores input. */
  readonly isResolving: boolean;
  readonly isOver: boolean;
  readonly seed: number | null;
}

/**
 * Presenter: exposes a Hexa Sort session to the screen, independently of the
 * board geometry. Unlike the other presenters it keeps the session in
 * `ResolvingState` after a placement and returns the cascade as frames, so
 * the screen can show it and call `resolutionDone()` when the animation
 * ends (D-22). Input is ignored meanwhile by the session itself (RN-06).
 */
export class SortGamePresenter<TCoord extends ICoord = HexCoord> {
  private readonly startedAt: number;
  private result: Promise<Either<Error, FinishGameOutput>> | null = null;

  constructor(
    private readonly game: SortGameSession<TCoord>,
    private readonly levelId: string,
    /** Goals the level asks for (RN-24), shown next to the counter. */
    private readonly goalTarget: number,
    private readonly finishGame: AsyncCommandService<
      FinishedGameSummary,
      FinishGameOutput
    >,
    private readonly now: () => number,
  ) {
    this.startedAt = now();
  }

  get view(): SortGameViewModel<TCoord> {
    const { state, status, outcome, seed } = this.game;
    return {
      board: toFrameView(this.cells()),
      tray: state.tray.chips,
      goals: state.goals,
      goalTarget: this.goalTarget,
      score: state.score,
      moveCount: state.moveCount,
      isResolving: status === 'resolving',
      isOver: outcome !== null,
      seed,
    };
  }

  /**
   * Places the tray stack on `cell` (RN-20). Returns the frames of the
   * cascade, first the board with the placed stack, or `null` when the
   * session rejected the move (an occupied cell, or one still resolving).
   */
  place(cell: TCoord): readonly SortFrameView<TCoord>[] | null {
    const before = this.cells();
    const stack = this.game.state.tray;
    const events: SortEvent<TCoord>[] = [];
    const stopListening = this.game.subscribe((event) => {
      if (isSortEvent<TCoord>(event)) {
        events.push(event);
      }
    });
    const result = this.game.applyMove({ cell });
    stopListening();
    if (result.kind !== 'applied') return null;
    return cascadeFrames(before, { cell, stack }, events).map(toFrameView);
  }

  /** The screen finished showing the cascade: input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  /** Finishes the game once, when it is over (CU-07). */
  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null {
    if (this.result !== null) return this.result;

    const summary = summarizeSortGame(
      this.game,
      this.levelId,
      Math.max(0, this.now() - this.startedAt),
    );
    if (summary === null) return null;
    this.result = this.finishGame.execute(summary);
    return this.result;
  }

  private cells(): SortCell<TCoord>[] {
    const { board } = this.game;
    return board.shape.coords.map((coord) => ({
      coord,
      stack: board.cellAt(coord) ?? null,
    }));
  }
}

function toFrameView<TCoord extends ICoord>(
  cells: readonly SortCell<TCoord>[],
): SortFrameView<TCoord> {
  return cells.map(({ coord, stack }) => ({
    coord,
    chips: stack?.chips ?? null,
  }));
}
