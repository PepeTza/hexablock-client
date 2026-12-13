import type { Either } from '@application/common/either';
import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type {
  ApplyMoveInput,
  ApplyMoveOutput,
} from '@application/use-cases/apply-move';
import type {
  PauseGameInput,
  PauseGameOutput,
} from '@application/use-cases/pause-game';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
import type { GameEngine } from '@domain/engine/game/game-engine';
import { PlayClock } from '@domain/engine/game/play-clock';
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  quitReason,
  type FinishedGameSummary,
  type FinishReason,
} from '@domain/progress/progress-model';
import type {
  LinesGameState,
  LinesRejectionReason,
  PlacePieceMove,
} from '@domain/variants/hexa-lines/lines-game';
import type { LineCleared } from '@domain/variants/hexa-lines/resolve-lines';

import {
  FinishGameOnce,
  unsavedFinishOutput,
} from '../game-session/finish-game-once';
import { GameSessionControls } from '../game-session/game-session-controls';
import {
  previewLinesPlacement,
  type LinesPlacementPreview,
} from './lines-placement-preview';

export type LinesGameSession<TCoord extends ICoord> = GameEngine<
  string,
  TCoord,
  PlacePieceMove<TCoord>,
  LinesGameState<TCoord>,
  LineCleared<TCoord>,
  LinesRejectionReason
>;

/** The commands the Lines presenter drives its game through (CU-02). */
export interface LinesGameCommands<TCoord extends ICoord> {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<
      PlacePieceMove<TCoord>,
      LinesGameState<TCoord>,
      LinesRejectionReason
    >,
    ApplyMoveOutput<LinesGameState<TCoord>, LinesRejectionReason>
  >;
}

/** Presenter: exposes Lines board, tray and session actions independently of board geometry. */
export class LinesGamePresenter<TCoord extends ICoord = HexCoord> {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly playClock: PlayClock;
  private readonly finishOnce: FinishGameOnce;

  constructor(
    private readonly game: LinesGameSession<TCoord>,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: LinesGameCommands<TCoord>,
    clock: IClock,
  ) {
    this.playClock = new PlayClock(game, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    game.subscribe((event) => {
      if (event.type === 'LineCleared') this.clearCount += event.linesCleared;
    });
    this.controls = new GameSessionControls(
      game,
      'hexa-lines',
      commands.pause,
      () => this.finish(this.summary(quitReason(game))),
    );
  }

  private clearCount = 0;

  get lastClear(): number {
    return this.clearCount;
  }

  private readonly placedSlots = new Map<string, number>();

  placedSlot(coord: TCoord): number | undefined {
    return this.placedSlots.get(coord.key());
  }

  get view() {
    return {
      board: this.game.board.shape.coords.map((coord) => ({
        coord,
        occupied: !this.game.board.isEmpty(coord),
      })),
      tray: this.game.state.tray.map((piece) => piece?.cells() ?? null),
      score: this.game.state.score,
      streak: this.game.state.streak,
      isResolving: this.game.status === 'resolving',
    };
  }

  preview(slot: number, anchor: TCoord): LinesPlacementPreview<TCoord> {
    return previewLinesPlacement(this.game, { slot, anchor });
  }

  place(slot: number, anchor: TCoord): boolean {
    const cells = this.game.state.tray[slot]?.cellsAt(anchor) ?? [];
    this.clearCount = 0;
    const applied = this.commands.apply
      .execute({
        gameId: 'hexa-lines',
        engine: this.game,
        move: { slot, anchor },
      })
      .fold(
        () => false,
        ({ result }) => result.kind === 'applied',
      );
    if (!applied) return false;
    for (const cell of cells) this.placedSlots.set(cell.key(), slot);
    for (const cell of this.game.board.shape.coords) {
      if (this.game.board.isEmpty(cell)) this.placedSlots.delete(cell.key());
    }
    return true;
  }

  /** The screen finished showing the resolution (RN-06): input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  finishIfOver(): Promise<Either<Error, FinishGameOutput>> | null {
    const reason = this.game.outcome;
    if (reason === null) return null;
    return this.finish(this.summary(reason));
  }

  /** Played result marked unsaved, for when `finishIfOver` returns `Left` or rejects. */
  unsavedResult(): FinishGameOutput | null {
    const reason = this.game.outcome;
    if (reason === null) return null;
    return unsavedFinishOutput(this.summary(reason));
  }

  /** Runs CU-07 once, or retries after a failed save, whether ended or quit. */
  private finish(
    summary: FinishedGameSummary,
  ): Promise<Either<Error, FinishGameOutput>> {
    return this.finishOnce.execute(summary);
  }

  private summary(reason: FinishReason): FinishedGameSummary {
    return {
      gameId: 'hexa-lines',
      levelId: null,
      reason,
      score: this.game.state.score,
      moveCount: this.game.state.moveCount,
      durationMs: this.playClock.elapsedMs,
      seed: this.game.seed,
    };
  }
}
