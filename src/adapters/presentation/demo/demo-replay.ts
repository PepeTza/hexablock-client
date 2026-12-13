import type {
  ApplyMoveInput,
  ApplyMoveOutput,
} from '@application/use-cases/apply-move';
import type { CommandService } from '@application/use-cases/use-case';
import type { DomainEvent } from '@domain/engine/events/domain-event';
import type { GameEngine } from '@domain/engine/game/game-engine';
import type { GameState } from '@domain/engine/game/game-state';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { GameId } from '@domain/progress/player-progress';

import type { BoardPoint, IBoardProjection } from '../board/board-projection';
import type { CellLook, ICellRenderer } from '../board/cell-renderer';

/**
 * A demo of a variant for the main menu (#118): the seed and the moves its
 * engine replays. The same seed and moves always give the same game
 * (RN-05), so the demo is identical every time and needs no recording.
 */
export interface DemoScript<TMove> {
  readonly seed: number;
  readonly moves: readonly TMove[];
}

/** One cell of a demo frame, its centre and corners measured at cell size 1. */
export interface DemoCellView {
  readonly key: string;
  readonly center: BoardPoint;
  readonly corners: readonly BoardPoint[];
  readonly look: CellLook;
}

/** What `step` did: played the next move, or started the demo again. */
export type DemoStep = 'played' | 'restarted';

/** What the menu sees of a demo, whatever its variant's types. */
export interface IDemoPlayer {
  /** The board as it is now. */
  readonly frame: readonly DemoCellView[];
  /** How many moves the demo plays before it starts again. */
  readonly length: number;
  /** Plays the next move, or starts again after the last one (a loop). */
  step(): DemoStep;
}

/**
 * Adapter: replays a `DemoScript` on the variant's real engine (`GameEngine`) and
 * shows its board through the variant's `ICellRenderer`. Generic over the
 * variant's cell, coordinate, move, state, event and rejection reason. If
 * the engine rejects a scripted move, the demo starts again.
 */
export class DemoReplay<
  TCell extends NonNullable<unknown>,
  TCoord extends ICoord,
  TMove,
  TState extends GameState,
  TEvent extends DomainEvent = DomainEvent,
  TReason extends string = string,
> implements IDemoPlayer {
  private game: GameEngine<TCell, TCoord, TMove, TState, TEvent, TReason>;
  private next = 0;

  constructor(
    private readonly start: (
      seed: number,
    ) => GameEngine<TCell, TCoord, TMove, TState, TEvent, TReason>,
    private readonly script: DemoScript<TMove>,
    private readonly renderer: ICellRenderer<TCell>,
    private readonly unit: IBoardProjection<TCoord>,
    private readonly gameId: GameId,
    /** Not wrapped with logging: a looping demo must not flood the log. */
    private readonly applyMove: CommandService<
      ApplyMoveInput<TMove, TState, TReason>,
      ApplyMoveOutput<TState, TReason>
    >,
  ) {
    this.game = start(script.seed);
  }

  get length(): number {
    return this.script.moves.length;
  }

  get frame(): readonly DemoCellView[] {
    const { board } = this.game;
    return board.shape.coords.map((coord) => ({
      key: coord.key(),
      center: this.unit.centerOf(coord),
      corners: this.unit.cornersOf(coord),
      look: this.renderer.look(board.cellAt(coord)),
    }));
  }

  step(): DemoStep {
    const move = this.script.moves[this.next];
    if (move === undefined) return this.restart();
    // A demo is an extra: a failure of the move command restarts it, never breaks the menu.
    const applied = this.applyMove
      .execute({ gameId: this.gameId, engine: this.game, move })
      .fold(
        () => false,
        ({ result }) => result.kind === 'applied',
      );
    if (!applied) return this.restart();
    this.game.resolutionDone();
    this.next += 1;
    return 'played';
  }

  private restart(): DemoStep {
    this.game = this.start(this.script.seed);
    this.next = 0;
    return 'restarted';
  }
}
