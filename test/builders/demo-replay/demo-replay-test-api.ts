import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import {
  type DemoCellView,
  DemoReplay,
  type DemoScript,
  type DemoStep,
  type IDemoPlayer,
} from '@adapters/presentation/demo/demo-replay';
import { ExceptionHandlingCommandServiceDecorator } from '@application/aspects/exception-handling-decorator';
import { ApplyMoveUseCase } from '@application/use-cases/apply-move';
import type { HexCoord } from '@domain/engine/hex/hex-coord';

import { cell, GameSessionMother } from '../game-session/game-session-mother';
import type { PlaceNumber } from '../game-session/test-variants';

/** Renderer of the number test variant: a cell with a number is black. */
const NUMBER_RENDERER: ICellRenderer<number> = {
  look: (value) => ({
    color: value === undefined ? 'white' : 'black',
    label: null,
  }),
};

/** The cells the demo's moves fill, in order: three cells of the board. */
const DEMO_CELLS: readonly HexCoord[] = [cell(0, 0), cell(1, 0), cell(0, 1)];

/** A move with a negative number, which the number rules throw on. */
const BROKEN_VALUE = -1;

/** What the demo's script holds, as `given` records it. */
type ScriptKind = 'fills-three-cells' | 'repeats-a-cell' | 'breaks-the-rules';

/** Every frame of a demo played through once, and what each step did. */
export interface PlayedDemo {
  readonly frames: readonly (readonly DemoCellView[])[];
  readonly steps: readonly DemoStep[];
}

/**
 * Plays a whole demo from a fresh player and records every frame, the
 * first one included, and what each step did.
 */
export function playThrough(player: IDemoPlayer): PlayedDemo {
  const frames = [player.frame];
  const steps: DemoStep[] = [];
  for (let move = 0; move < player.length; move += 1) {
    steps.push(player.step());
    frames.push(player.frame);
  }
  return { frames, steps };
}

/**
 * Testing API: a menu demo replayed on a real engine (`DemoReplay`, #118).
 * `given` records what its script does: fill three cells, play a cell that
 * is already taken, or break the rules; `when` builds the demo on the number
 * test variant of `GameSessionMother` and reads its frame or plays it;
 * `then` checks the board shown and what each step did.
 */
export class DemoReplayTestAPI {
  private script: ScriptKind = 'fills-three-cells';
  private frame: readonly DemoCellView[] | undefined;
  private steps: readonly DemoStep[] | undefined;
  private runs: readonly PlayedDemo[] | undefined;

  /** The second move fills the cell the first one filled. */
  givenTheSecondMoveRepeatsACell(): this {
    this.script = 'repeats-a-cell';
    return this;
  }

  /** The second move makes the rules throw instead of rejecting it. */
  givenTheSecondMoveBreaksTheRules(): this {
    this.script = 'breaks-the-rules';
    return this;
  }

  whenTheFirstFrameIsRead(): this {
    this.frame = this.demo().frame;
    return this;
  }

  whenTheDemoPlays(steps: number): this {
    const demo = this.demo();
    const done: DemoStep[] = [];
    for (let step = 0; step < steps; step += 1) done.push(demo.step());
    this.steps = done;
    this.frame = demo.frame;
    return this;
  }

  /** The whole script, then one step more, which starts the demo again. */
  whenTheDemoPlaysPastItsLastMove(): this {
    return this.whenTheDemoPlays(DEMO_CELLS.length + 1);
  }

  /** The whole script, the step that starts it again, and one step more. */
  whenTheDemoStepsOnceAfterStartingAgain(): this {
    return this.whenTheDemoPlays(DEMO_CELLS.length + 2);
  }

  /** Two fresh demos are played through, one after the other. */
  whenTheDemoIsPlayedThroughTwice(): this {
    this.runs = [playThrough(this.demo()), playThrough(this.demo())];
    return this;
  }

  /** Six corners around each centre, at cell size 1: the 3rd straight down. */
  thenEveryCellHasItsCorners(): this {
    expect(this.shown().length).toBeGreaterThanOrEqual(DEMO_CELLS.length);
    for (const { center, corners } of this.shown()) {
      expect(corners).toHaveLength(6);
      expect(corners[2]?.x).toBeCloseTo(center.x);
      expect(corners[2]?.y).toBeCloseTo(center.y + 1);
    }
    return this;
  }

  /** The board shows the first `count` cells of the script filled, no more. */
  thenTheBoardShowsTheFirstMoves(count: number): this {
    expect(this.shown().map(({ key }) => key)).toEqual(
      expect.arrayContaining(DEMO_CELLS.map((coord) => coord.key())),
    );
    const filled = new Set(
      DEMO_CELLS.slice(0, count).map((coord) => coord.key()),
    );
    expect(this.shown().map(({ key, look }) => [key, look.color])).toEqual(
      this.shown().map(({ key }) => [key, filled.has(key) ? 'black' : 'white']),
    );
    return this;
  }

  thenTheLastStepStartsAgain(): this {
    expect(this.steps?.at(-1)).toBe<DemoStep>('restarted');
    return this;
  }

  /** Same seed and moves, same game (RN-05), and every move was played. */
  thenBothRunsShowTheSameGame(): this {
    const [first, second] = this.runs ?? [];
    expect(first).toBeDefined();
    expect(second?.frames).toEqual(first?.frames);
    expect(first?.steps).toEqual(DEMO_CELLS.map(() => 'played'));
    return this;
  }

  private demo(): IDemoPlayer {
    const script: DemoScript<PlaceNumber> = { seed: 7, moves: this.moves() };
    return new DemoReplay(
      () => GameSessionMother.aNumberGame(),
      script,
      NUMBER_RENDERER,
      new HexBoardProjection({ x: 0, y: 0 }, 1),
      'hexa-lines',
      new ExceptionHandlingCommandServiceDecorator(new ApplyMoveUseCase()),
    );
  }

  private moves(): readonly PlaceNumber[] {
    const [first, second, third] = DEMO_CELLS.map((coord) => ({
      cell: coord,
      value: 1,
    }));
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('DemoReplayTestAPI: the demo needs three cells');
    }
    if (this.script === 'repeats-a-cell') return [first, first, third];
    if (this.script === 'breaks-the-rules') {
      return [first, { ...second, value: BROKEN_VALUE }, third];
    }
    return [first, second, third];
  }

  private shown(): readonly DemoCellView[] {
    if (this.frame === undefined) {
      throw new Error('DemoReplayTestAPI: read a frame or play the demo');
    }
    return this.frame;
  }
}
