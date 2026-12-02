import type { GameEngine } from '@domain/engine/game/game-engine';
import type { GameState } from '@domain/engine/game/game-state';
import type { ICoord } from '@domain/engine/geometry/coord';

import type { BoardPoint, IBoardProjection } from '../board/board-projection';

/**
 * A demo of a variant for the main menu (#118): the seed and the moves its
 * engine replays. The same seed and moves always give the same game
 * (RN-05), so the demo is identical every time and needs no recording.
 */
export interface DemoScript<TMove> {
  readonly seed: number;
  readonly moves: readonly TMove[];
}

/** A short text drawn on a cell (a tile's value, a stack's height). */
export interface CellLabel {
  readonly text: string;
  readonly color: string;
}

/** How one cell of a demo looks: its colour and an optional label. */
export interface CellLook {
  readonly color: string;
  readonly label: CellLabel | null;
}

/**
 * Port (DIP) of the variant's cell renderer (`EXTENSIBILITY.md` §2): how a
 * cell's content looks, `undefined` for an empty cell. Each game screen
 * implements it with its own colours, so the menu draws every variant's
 * demo with the same generic board and no `if` per variant.
 */
export interface ICellRenderer<TCell> {
  look(cell: TCell | undefined): CellLook;
}

/** One cell of a demo frame, its centre measured at cell size 1. */
export interface DemoCellView {
  readonly key: string;
  readonly center: BoardPoint;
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
 * Replays a `DemoScript` on the variant's real engine (`GameEngine`) and
 * shows its board through the variant's `ICellRenderer`. Generic over the
 * variant's cell, coordinate, move and state, so its types never leave the
 * variant's registration (no casts). A move the engine rejects (a demo
 * written for older rules) starts the demo again instead of freezing it.
 */
export class DemoReplay<
  TCell extends NonNullable<unknown>,
  TCoord extends ICoord,
  TMove,
  TState extends GameState,
> implements IDemoPlayer {
  private game: GameEngine<TCell, TCoord, TMove, TState>;
  private next = 0;

  constructor(
    private readonly start: (
      seed: number,
    ) => GameEngine<TCell, TCoord, TMove, TState>,
    private readonly script: DemoScript<TMove>,
    private readonly renderer: ICellRenderer<TCell>,
    private readonly unit: IBoardProjection<TCoord>,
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
      look: this.renderer.look(board.cellAt(coord)),
    }));
  }

  step(): DemoStep {
    const move = this.script.moves[this.next];
    if (move === undefined) return this.restart();
    const result = this.game.applyMove(move);
    if (result.kind === 'rejected') return this.restart();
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
