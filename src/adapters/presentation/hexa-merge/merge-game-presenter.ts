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
import { beatsHighScore } from '@domain/progress/high-score-progress';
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

/** What one slide produced, returned to the screen (CU-02). */
export interface MergeSlide<TCoord extends ICoord> {
  /** Where every tile went, with its value before merging. */
  readonly travels: readonly MergeTileTravel<TCoord>[];
  /** The cells where a merge left a new tile. */
  readonly merged: readonly TCoord[];
  /** The combo of this slide and the piano note it plays (RN-29). */
  readonly combo: number;
  readonly sound: number;
  /** Points this slide added to the score. */
  readonly points: number;
  /** This slide is the first of the game to beat the saved high score. */
  readonly newRecord: boolean;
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
export interface MergeGameCommands<TCoord extends ICoord = HexCoord> {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<
      SlideMove,
      MergeState,
      MergeRejectionReason,
      MergeEvent<TCoord, Tile>
    >,
    ApplyMoveOutput<MergeState, MergeRejectionReason, MergeEvent<TCoord, Tile>>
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
    private readonly commands: MergeGameCommands<TCoord>,
    clock: IClock,
    /** The saved high score when the game started, or `null` if unknown. */
    private readonly highScore: number | null = null,
    private readonly comboRules: MergeComboRules = DEFAULT_MERGE_RULES.combo,
  ) {
    this.playClock = new PlayClock(game, clock);
    this.finishOnce = new FinishGameOnce(finishGame);
    this.controls = new GameSessionControls(
      game,
      'hexa-merge',
      commands.pause,
      () => this.finish(this.summary(quitReason(game))),
    );
  }

  private fusionStreak = 0;
  private recordBeaten = false;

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

  /** Slides every tile; `null` when nothing could move (CU-02 A1). */
  slide(direction: Direction): MergeSlide<TCoord> | null {
    return this.commands.apply
      .execute({
        gameId: 'hexa-merge',
        engine: this.game,
        move: { direction },
      })
      .fold(
        () => null,
        ({ result }) =>
          result.kind === 'applied'
            ? this.slideOf(result.points, result.events)
            : null,
      );
  }

  private slideOf(
    points: number,
    events: readonly MergeEvent<TCoord, Tile>[],
  ): MergeSlide<TCoord> {
    const travels: MergeTileTravel<TCoord>[] = [];
    const merged: TCoord[] = [];
    const mergedValues: number[] = [];
    for (const event of events) {
      if (event.type === 'TileMoved') {
        travels.push({
          from: event.from,
          to: event.to,
          value: event.tile.value,
        });
      } else if (event.type === 'TileMerged') {
        merged.push(event.cell);
        mergedValues.push(event.tile.value);
      }
    }
    const feedback = evaluateMergeCombo(
      mergedValues,
      this.fusionStreak,
      this.comboRules,
    );
    this.fusionStreak = feedback.nextStreak;
    return {
      travels,
      merged,
      combo: feedback.combo,
      sound: feedback.sound,
      points,
      newRecord: this.beatsRecordNow(),
    };
  }

  /** True only for the first slide whose score beats the high score. */
  private beatsRecordNow(): boolean {
    if (this.recordBeaten || this.highScore === null) return false;
    this.recordBeaten = beatsHighScore(this.game.state.score, this.highScore);
    return this.recordBeaten;
  }

  /** The screen finished showing the resolution (RN-06): input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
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
