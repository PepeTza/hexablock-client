import type {
  FinishGameCommand,
  FinishGameOutput,
} from '@application/use-cases/finish-game';
import type { AudioEffectCue } from '@application/ports/audio-player';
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
import type { IClock } from '@domain/engine/time/clock';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { beatsHighScore } from '@domain/progress/high-score-progress';
import {
  summarizeLinesGame,
  summarizeLinesQuit,
  type LinesGameState,
  type LinesRejectionReason,
  type PlacePieceMove,
} from '@domain/variants/hexa-lines/lines-game';
import type { LinesEvent } from '@domain/variants/hexa-lines/resolve-lines';

import type { GameSessionControls } from '../game-session/game-session-controls';
import { comboNotes, recordSound } from '../game-session/game-sounds';
import {
  GameSessionFrame,
  type FinishedListener,
} from '../game-session/game-session-frame';
import {
  previewLinesPlacement,
  type LinesPlacementPreview,
} from './lines-placement-preview';

export type LinesGameSession<TCoord extends ICoord> = GameEngine<
  string,
  TCoord,
  PlacePieceMove<TCoord>,
  LinesGameState<TCoord>,
  LinesEvent<TCoord>,
  LinesRejectionReason
>;

/** The commands the Lines presenter drives its game through (CU-02). */
export interface LinesGameCommands<TCoord extends ICoord> {
  readonly pause: CommandService<PauseGameInput, PauseGameOutput>;
  readonly apply: CommandService<
    ApplyMoveInput<
      PlacePieceMove<TCoord>,
      LinesGameState<TCoord>,
      LinesRejectionReason,
      LinesEvent<TCoord>
    >,
    ApplyMoveOutput<
      LinesGameState<TCoord>,
      LinesRejectionReason,
      LinesEvent<TCoord>
    >
  >;
}

/** What one placement produced, returned to the screen (CU-02). */
export interface LinesPlacement {
  /** Lines this placement cleared (RN-09). */
  readonly combo: number;
  /** Consecutive placements that cleared lines, this one included (RN-10). */
  readonly streak: number;
  /** Points this placement added to the score. */
  readonly points: number;
  /** This placement is the first of the game to beat the saved high score. */
  readonly newRecord: boolean;
  /** What the screen plays, each when it shows that part (RF-18). */
  readonly sounds: LinesSounds;
}

/** The sounds of one placement, in the order the screen shows them. */
export interface LinesSounds {
  /** As the piece lands. */
  readonly place: AudioEffectCue;
  /** One rising note per cleared line, with its notice. */
  readonly lines: readonly AudioEffectCue[];
  /** With the new-record notice. */
  readonly record: AudioEffectCue | null;
}

/** Presenter: exposes Lines board, tray and session actions independently of board geometry. */
export class LinesGamePresenter<TCoord extends ICoord = HexCoord> {
  /** Pause, resume and quit (CU-06). */
  readonly controls: GameSessionControls;
  private readonly frame: GameSessionFrame;

  constructor(
    private readonly game: LinesGameSession<TCoord>,
    finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>,
    private readonly commands: LinesGameCommands<TCoord>,
    clock: IClock,
    /** The saved high score when the game started, or `null` if unknown. */
    private readonly highScore: number | null = null,
  ) {
    this.frame = new GameSessionFrame(
      game,
      'hexa-lines',
      finishGame,
      commands.pause,
      clock,
      {
        ended: (durationMs) => summarizeLinesGame(game, durationMs),
        quit: (durationMs) => summarizeLinesQuit(game, durationMs),
      },
    );
    this.controls = this.frame.controls;
  }

  private recordBeaten = false;

  private readonly placedColors = new Map<string, number>();

  placedColorIndex(coord: TCoord): number | undefined {
    return this.placedColors.get(coord.key());
  }

  /** Rotate the same colors once per deal, independently of game randomness. */
  trayColorIndex(slot: number): number {
    const { moveCount, tray } = this.game.state;
    const deal = Math.floor(moveCount / tray.length);
    return (slot + deal) % tray.length;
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

  /** Places a tray piece; `null` when the move was rejected (CU-02 A1). */
  place(slot: number, anchor: TCoord): LinesPlacement | null {
    const cells = this.game.state.tray[slot]?.cellsAt(anchor) ?? [];
    const colorIndex = this.trayColorIndex(slot);
    const placement = this.commands.apply
      .execute({
        gameId: 'hexa-lines',
        engine: this.game,
        move: { slot, anchor },
      })
      .fold(
        () => null,
        ({ result }) =>
          result.kind === 'applied'
            ? this.placementOf(result.points, result.events)
            : null,
      );
    if (placement === null) return null;
    for (const cell of cells) this.placedColors.set(cell.key(), colorIndex);
    for (const cell of this.game.board.shape.coords) {
      if (this.game.board.isEmpty(cell)) this.placedColors.delete(cell.key());
    }
    return placement;
  }

  private placementOf(
    points: number,
    events: readonly LinesEvent<TCoord>[],
  ): LinesPlacement {
    let combo = 0;
    let streak = 0;
    for (const event of events) {
      if (event.type === 'LinesResolved') ({ combo, streak } = event);
    }
    const newRecord = this.beatsRecordNow();
    return {
      combo,
      streak,
      points,
      newRecord,
      sounds: {
        place: 'move',
        lines: comboNotes(combo),
        record: recordSound(newRecord),
      },
    };
  }

  /** True only for the first move whose score beats the high score. */
  private beatsRecordNow(): boolean {
    if (this.recordBeaten || this.highScore === null) return false;
    this.recordBeaten = beatsHighScore(this.game.state.score, this.highScore);
    return this.recordBeaten;
  }

  /** The screen finished showing the resolution (RN-06): input is accepted again. */
  resolutionDone(): void {
    this.game.resolutionDone();
  }

  /** Observer: the result once the game has ended (CU-07); see the frame. */
  onFinished(listener: FinishedListener): () => void {
    return this.frame.onFinished(listener);
  }

  /** Saves the ended game again, after the result screen's retry. */
  retryFinish(): void {
    this.frame.retryFinish();
  }
}
