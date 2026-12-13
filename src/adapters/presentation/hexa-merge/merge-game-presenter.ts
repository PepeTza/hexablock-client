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
  UndoMoveInput,
  UndoMoveOutput,
} from '@application/use-cases/undo-move';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';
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
import {
  DEFAULT_MERGE_RULES,
  evaluateMergeCombo,
  type MergeComboRules,
} from '@domain/variants/hexa-merge/merge-rules-config';
import { mergeTiles } from '@domain/variants/hexa-merge/merge-tiles';
import type { SlideMove } from '@domain/variants/hexa-merge/slide-tiles';
import type { Tile } from '@domain/variants/hexa-merge/tile';

import {
  FinishGameOnce,
  unsavedFinishOutput,
} from '../game-session/finish-game-once';
import { GameSessionControls } from '../game-session/game-session-controls';

export type MergeGameSession<TCoord extends ICoord> = GameEngine<
  Tile,
  TCoord,
  SlideMove,
  MergeState,
  MergeEvent<TCoord, Tile>,
  MergeRejectionReason
>;

export interface MergeTileTravel<TCoord extends ICoord> {
  readonly from: TCoord;
  readonly to: TCoord;
  readonly value: number;
}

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
  readonly isResolving: boolean;
  readonly seed: number | null;
}

/** The commands the Merge presenter drives its game through (CU-02, CU-04). */
export interface MergeGameCommands {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<SlideMove, MergeState, MergeRejectionReason>,
    ApplyMoveOutput<MergeState, MergeRejectionReason>
  >;
  readonly undo: CommandService<
    UndoMoveInput<MergeState>,
    UndoMoveOutput<MergeState>
  >;
}

/** Presenter: exposes Hexa Merge board and session actions independently of board geometry. */
export class MergeGamePresenter<TCoord extends ICoord = HexCoord> {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly playClock: PlayClock;
  private readonly finishOnce: FinishGameOnce;

  constructor(
    private readonly game: MergeGameSession<TCoord>,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: MergeGameCommands,
    clock: IClock,
    private readonly comboRules: MergeComboRules = DEFAULT_MERGE_RULES.combo,
  ) {
    this.playClock = new PlayClock(game, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    game.subscribe((event) => {
      if (event.type === 'TileMerged') {
        this.mergedCells.push(event.cell);
        this.mergedValues.push(event.tile.value);
      }
    });
    this.controls = new GameSessionControls(
      game,
      'hexa-merge',
      commands.pause,
      () => this.finish(this.summary(quitReason(game))),
    );
  }

  private fusionStreak = 0;
  private mergedValues: number[] = [];
  private mergeFeedback = { combo: 0, sound: 0 };

  get lastMergeFeedback(): Readonly<{ combo: number; sound: number }> {
    return this.mergeFeedback;
  }

  private mergedCells: TCoord[] = [];

  get lastMergedCells(): readonly TCoord[] {
    return this.mergedCells;
  }

  get view(): MergeGameViewModel<TCoord> {
    const { board, state, canUndo, outcome, seed, status } = this.game;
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
      isResolving: status === 'resolving',
      seed,
    };
  }

  slide(direction: Direction): boolean {
    this.mergedCells = [];
    this.mergedValues = [];
    const applied = this.commands.apply
      .execute({
        gameId: 'hexa-merge',
        engine: this.game,
        move: { direction },
      })
      .fold(
        () => false,
        ({ result }) => result.kind === 'applied',
      );
    if (!applied) return false;
    const feedback = evaluateMergeCombo(
      this.mergedValues,
      this.fusionStreak,
      this.comboRules,
    );
    this.fusionStreak = feedback.nextStreak;
    this.mergeFeedback = { combo: feedback.combo, sound: feedback.sound };
    return true;
  }

  /** The screen finished showing the resolution (RN-06): input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  /** Uses the same lane compaction as the rules to identify each original tile. */
  slideWithMotion(
    direction: Direction,
  ): readonly MergeTileTravel<TCoord>[] | null {
    const before = this.game.board.clone();
    if (!this.slide(direction)) return null;
    const travel: MergeTileTravel<TCoord>[] = [];
    mergeTiles(before, direction, (from, to, tile) => {
      travel.push({ from, to, value: tile.value });
    });
    return travel;
  }

  undo(): boolean {
    const undone = this.commands.undo
      .execute({ gameId: 'hexa-merge', engine: this.game })
      .fold(
        () => false,
        (output) => output.undone,
      );
    if (!undone) return false;
    this.fusionStreak = 0;
    this.mergeFeedback = { combo: 0, sound: 0 };
    return true;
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
