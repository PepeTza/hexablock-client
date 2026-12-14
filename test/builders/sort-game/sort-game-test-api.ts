import type { GameOutcome } from '@domain/engine/events/domain-event';
import type {
  GameStatus,
  MoveResult,
} from '@domain/engine/game/session-states';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import { cascadeFrames } from '@domain/variants/hexa-sort/cascade-frames';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import type { SortEvent } from '@domain/variants/hexa-sort/resolve-cascade';
import {
  summarizeSortGame,
  summarizeSortQuit,
  type SortRejectionReason,
} from '@domain/variants/hexa-sort/sort-game';
import { DEFAULT_CLEAR_AT } from '@domain/variants/hexa-sort/sort-rules';
import type { SortTrayConfig } from '@domain/variants/hexa-sort/sort-stack-source';

import {
  type SortCell,
  type SortGameOverrides,
  type SortGeometry,
  type SortPositionOn,
  type SortStackKind,
  type TrayDeal,
  SortGameMother,
} from './sort-game-mother';

/** Something a test can be refused with: an error class such as `RangeError`. */
type ErrorType = abstract new (...args: never[]) => Error;

/** The level the summaries are written for. */
const LEVEL_ID = 'sort-01';

type Chips = readonly number[] | undefined;

/** What the same moves left after each one: the tray and the named cells. */
type Trace = readonly (readonly [Chips, readonly Chips[]])[];

/**
 * The session seen without its coordinate type: everything the Testing API
 * asks of it, by cell names. One per geometry, built by `tableOn`.
 */
interface SortTable {
  readonly seed: number;
  readonly deal: TrayDeal;
  readonly boardSize: number;
  readonly score: number;
  readonly moveCount: number;
  readonly goals: number;
  readonly tray: ColorStack;
  readonly status: GameStatus;
  readonly outcome: GameOutcome | null;
  /** The state object, to tell whether a move replaced it. */
  readonly stateIdentity: unknown;
  neighboursOf(cell: SortCell): number;
  stackOn(cell: SortCell): Chips;
  /** The chips on every cell of the board, in the board's order. */
  board(): readonly Chips[];
  /** The stacks the tray deals next, without advancing it. */
  comingTrays(count: number): readonly ColorStack[];
  place(cell: SortCell): MoveResult<SortRejectionReason>;
  preview(cell: SortCell): 'applied' | 'rejected';
  resolutionDone(): void;
  /** The frames of the last placement, and the board the engine kept. */
  replay(): {
    readonly events: number;
    readonly frames: number;
    readonly lastFrame: readonly (readonly [string, Chips | null])[];
    readonly board: readonly (readonly [string, Chips | null])[];
  };
  summarize(durationMs: number): FinishedGameSummary | null;
  summarizeQuit(durationMs: number): FinishedGameSummary;
}

/**
 * Testing API: a Hexa Sort session (RN-20 to RN-25, RN-40, CU-02, CU-06).
 * `given` records the geometry, the seed, the tray, the stacks around it and
 * the moves already played; `when` asks the Mother for the session, replays
 * them and starts, places, previews, deals or summarizes; `then` checks the
 * board, the tray, the counters and the outcome.
 */
export class SortGameTestAPI {
  private overrides: SortGameOverrides = {};
  private readonly stacks: { cell: SortCell; stack: SortStackKind }[] = [];
  private readonly blocked: SortCell[] = [];
  private readonly moves: { cell: SortCell; settle: boolean }[] = [];

  private started: SortTable | null = null;
  private startError: unknown = null;
  private stateBefore: unknown = null;
  private boardBefore: readonly Chips[] = [];
  private comingBefore: readonly Chips[] = [];
  private result: MoveResult<SortRejectionReason> | null = null;
  private previewed: 'applied' | 'rejected' | null = null;
  private dealt: readonly ColorStack[] = [];
  private traces: readonly Trace[] = [];
  private summary: FinishedGameSummary | null | undefined;
  private durationMs = 0;

  // GIVEN
  givenTheGeometry(geometry: SortGeometry): this {
    return this.with({ geometry });
  }

  givenTheSeed(seed: number): this {
    return this.with({ seed });
  }

  /** A seed whose first tray stack has two colours (it searches the seed). */
  givenATwoColourTray(): this {
    return this.with({ twoColourTray: true });
  }

  givenTheRadius(radius: number): this {
    return this.with({ radius });
  }

  givenTheGoalTarget(goals: number): this {
    return this.with({ goalTarget: goals });
  }

  givenTheTray(tray: Partial<SortTrayConfig>): this {
    return this.with({ tray: { ...this.overrides.tray, ...tray } });
  }

  givenBlocked(...cells: SortCell[]): this {
    this.blocked.push(...cells);
    return this;
  }

  givenTheStack(cell: SortCell, stack: SortStackKind): this {
    this.stacks.push({ cell, stack });
    return this;
  }

  /** Every cell but these holds a stack the tray never joins. */
  givenEveryCellFilledBut(...cells: SortCell[]): this {
    return this.with({ everyCellFilledBut: cells });
  }

  givenPlaced(cell: SortCell): this {
    this.moves.push({ cell, settle: true });
    return this;
  }

  /** The placement is played, but its cascade is still on screen. */
  givenPlacedWhileTheCascadeShows(cell: SortCell): this {
    this.moves.push({ cell, settle: false });
    return this;
  }

  // WHEN
  whenTheGameStarts(): this {
    try {
      this.table();
    } catch (error) {
      this.startError = error;
    }
    return this;
  }

  whenPlacing(cell: SortCell): this {
    const table = this.table();
    this.remember(table);
    this.result = table.place(cell);
    if (this.result.kind === 'applied') table.resolutionDone();
    return this;
  }

  whenPreviewing(cell: SortCell): this {
    const table = this.table();
    this.remember(table);
    this.previewed = table.preview(cell);
    return this;
  }

  whenTheNextTraysAreDealt(count: number): this {
    this.dealt = this.table().comingTrays(count);
    return this;
  }

  /** Two sessions from the same Mother data play the same moves. */
  whenTheSameMovesArePlayedTwice(...cells: SortCell[]): this {
    this.traces = [this.trace(cells), this.trace(cells)];
    return this;
  }

  whenTheGameIsSummarizedAfter(seconds: number): this {
    this.durationMs = seconds * 1000;
    this.summary = this.table().summarize(this.durationMs);
    return this;
  }

  whenTheGameIsQuitAfter(seconds: number): this {
    this.durationMs = seconds * 1000;
    this.summary = this.table().summarizeQuit(this.durationMs);
    return this;
  }

  // THEN
  thenTheBoardHas(cells: number): this {
    expect(this.table().boardSize).toBe(cells);
    return this;
  }

  thenTheCentreHasNeighbours(count: number): this {
    expect(this.table().neighboursOf('centre')).toBe(count);
    return this;
  }

  /** No move, point or goal yet, and one stack of the level's heights waits. */
  thenTheGameIsFresh(): this {
    const table = this.table();
    const { minHeight, maxHeight } = table.deal.tray;
    expect(table.tray.height).toBeGreaterThanOrEqual(minHeight);
    expect(table.tray.height).toBeLessThanOrEqual(maxHeight);
    expect([table.score, table.moveCount, table.goals]).toEqual([0, 0, 0]);
    return this;
  }

  thenTheStartIsRefusedWith(errorType: ErrorType): this {
    expect(this.started).toBeNull();
    expect(this.startError).toBeInstanceOf(errorType);
    return this;
  }

  thenTheMoveIsApplied(): this {
    expect(this.played().kind).toBe('applied');
    return this;
  }

  thenTheMoveIsRejectedBecause(reason: SortRejectionReason | 'finished'): this {
    expect(this.played()).toEqual({ kind: 'rejected', reason });
    return this;
  }

  /** The move's cascade ends the game with this outcome (RN-24). */
  thenTheMoveEndsTheGameIn(outcome: GameOutcome): this {
    expect(this.played()).toMatchObject({
      kind: 'applied',
      pendingOutcome: outcome,
    });
    return this;
  }

  thenTheMoveKeepsTheGameGoing(): this {
    expect(this.played()).toMatchObject({
      kind: 'applied',
      pendingOutcome: null,
    });
    return this;
  }

  thenTheGameEndsIn(outcome: GameOutcome): this {
    expect(this.table().status).toBe('finished');
    expect(this.table().outcome).toBe(outcome);
    return this;
  }

  thenTheGameIsStillPlaying(): this {
    expect(this.table().status).toBe('playing');
    return this;
  }

  thenTheStackIs(cell: SortCell, chips: readonly number[]): this {
    expect(this.table().stackOn(cell)).toEqual(chips);
    return this;
  }

  thenTheCellIsEmpty(cell: SortCell): this {
    expect(this.table().stackOn(cell)).toBeUndefined();
    return this;
  }

  /** No cell of the board is left empty after the move. */
  thenTheBoardIsFull(): this {
    expect(this.table().board()).not.toContain(undefined);
    return this;
  }

  thenTheCellHoldsTheTray(cell: SortCell): this {
    expect(this.table().stackOn(cell)).toEqual(this.deal().first.chips);
    return this;
  }

  /** The tray stack, with one more chip of its top colour from a neighbour. */
  thenTheCellHoldsTheTrayPlusOneChipOfItsTop(cell: SortCell): this {
    const { first } = this.deal();
    expect(this.table().stackOn(cell)).toEqual([...first.chips, first.top()]);
    return this;
  }

  /** `count` chips of the colour the tray's `matching` stacks sit on. */
  thenTheCellHoldsChipsOfTheOtherColour(cell: SortCell, count: number): this {
    const { first, tray } = this.deal();
    const other = (first.top() + 1) % tray.colors;
    expect(this.table().stackOn(cell)).toEqual(Array(count).fill(other));
    return this;
  }

  /** The tray offers the stack the seed deals after the first one. */
  thenTheNextTrayIsDealt(): this {
    expect(this.table().tray.chips).toEqual(this.deal().second.chips);
    return this;
  }

  thenTheMovesPlayedAre(count: number): this {
    expect(this.table().moveCount).toBe(count);
    return this;
  }

  thenTheGoalsAre(count: number): this {
    expect(this.table().goals).toBe(count);
    return this;
  }

  /** The tower's nine chips and the tray's top run were cleared (RN-40). */
  thenTheScoreIsTheTowerAndTheTrayRun(): this {
    expect(this.table().score).toBe(this.towerScore());
    return this;
  }

  /**
   * Only what the tray keeps under its top run and the chip under the tower
   * are left on these cells (RN-23: the chips under a goal stay).
   */
  thenOnlyTheTrayRestAndTheTowerBaseAreLeft(...cells: SortCell[]): this {
    const { first } = this.deal();
    const left = cells.reduce(
      (sum, cell) => sum + (this.table().stackOn(cell)?.length ?? 0),
      0,
    );
    expect(left).toBe(first.height - first.topRun() + 1);
    return this;
  }

  /** The board, the tray, the counters and the coming stacks are as before. */
  thenNothingChanged(): this {
    const table = this.table();
    expect(table.stateIdentity).toBe(this.stateBefore);
    expect(table.board()).toEqual(this.boardBefore);
    expect(table.comingTrays(3).map(({ chips }) => chips)).toEqual(
      this.comingBefore,
    );
    return this;
  }

  thenThePreviewIsApplied(): this {
    expect(this.previewed).toBe('applied');
    return this;
  }

  /** Every dealt stack keeps the level's heights and colour limits (RN-20). */
  thenEveryStackKeepsTheTrayLimits(): this {
    const { colors, minHeight, maxHeight, maxColorsPerStack } =
      this.deal().tray;
    expect(this.dealt.length).toBeGreaterThan(0);
    for (const { chips, height } of this.dealt) {
      const distinct = new Set(chips).size;
      expect(height).toBeGreaterThanOrEqual(minHeight);
      expect(height).toBeLessThanOrEqual(maxHeight);
      expect(distinct).toBeLessThanOrEqual(maxColorsPerStack);
      expect(chips.every((chip) => chip < colors)).toBe(true);
      // Neighbouring runs never share a colour.
      expect(runsOf(chips)).toBe(distinct);
    }
    return this;
  }

  thenEveryStackHasOneColour(): this {
    expect(this.dealt.length).toBeGreaterThan(0);
    expect(this.dealt.every(({ chips }) => new Set(chips).size === 1)).toBe(
      true,
    );
    return this;
  }

  /** Both sessions dealt and left the same stacks after every move. */
  thenBothGamesMatch(): this {
    const [first, second] = this.traces;
    expect(first?.length).toBeGreaterThan(0);
    expect(first).toEqual(second);
    return this;
  }

  /** The frames a screen shows end on the board the engine kept (RN-06). */
  thenTheReplayEndsOnTheBoard(): this {
    const { events, frames, lastFrame, board } = this.table().replay();
    expect(events).toBeGreaterThan(0);
    expect(frames).toBe(events + 1);
    expect(lastFrame).toEqual(board);
    return this;
  }

  /** The summary of the end, scored as `score` (RN-40), with the seed (RF-16). */
  thenTheSummaryIs(
    reason: 'victory' | 'defeat' | 'quit',
    score: number | 'the tower and the tray run',
    moves: number,
  ): this {
    expect(this.summary).toEqual({
      gameId: 'hexa-sort',
      levelId: LEVEL_ID,
      reason,
      score: score === 'the tower and the tray run' ? this.towerScore() : score,
      moveCount: moves,
      durationMs: this.durationMs,
      seed: this.table().seed,
    });
    return this;
  }

  thenThereIsNoSummary(): this {
    expect(this.summary).toBeNull();
    return this;
  }

  private with(overrides: SortGameOverrides): this {
    this.overrides = { ...this.overrides, ...overrides };
    return this;
  }

  private remember(table: SortTable): void {
    this.stateBefore = table.stateIdentity;
    this.boardBefore = table.board();
    this.comingBefore = table.comingTrays(3).map(({ chips }) => chips);
  }

  private towerScore(): number {
    return DEFAULT_CLEAR_AT - 1 + this.deal().first.topRun();
  }

  private deal(): TrayDeal {
    return this.table().deal;
  }

  private positionData(): SortGameOverrides {
    return { ...this.overrides, stacks: this.stacks, blocked: this.blocked };
  }

  /** The session, asked of the Mother once and brought to the given moves. */
  private table(): SortTable {
    if (this.started !== null) return this.started;
    const table = tableFor(this.positionData());
    for (const { cell, settle } of this.moves) {
      const result = table.place(cell);
      if (result.kind !== 'applied') {
        throw new Error(
          `SortGameTestAPI: a given move was rejected (${result.reason})`,
        );
      }
      if (settle) table.resolutionDone();
    }
    this.started = table;
    return table;
  }

  private trace(cells: readonly SortCell[]): Trace {
    const table = tableFor(this.positionData());
    const coming: Chips = table.comingTrays(20).flatMap(({ chips }) => chips);
    return [
      [coming, []],
      ...cells.map((cell): readonly [Chips, readonly Chips[]] => {
        table.place(cell);
        table.resolutionDone();
        return [table.tray.chips, cells.map((each) => table.stackOn(each))];
      }),
    ];
  }

  private played(): MoveResult<SortRejectionReason> {
    if (this.result === null)
      throw new Error('SortGameTestAPI: no move was played');
    return this.result;
  }
}

function tableFor(data: SortGameOverrides): SortTable {
  const position = SortGameMother.aSortGame(data);
  // Both branches are the same call: TypeScript cannot infer the coordinate
  // type from the union, so each branch narrows it first.
  return position.geometry === 'hexagonal'
    ? tableOn(position)
    : tableOn(position);
}

/** How many runs of one colour make up the chips. */
function runsOf(chips: readonly number[]): number {
  return chips.filter((chip, i) => i === 0 || chip !== chips[i - 1]).length;
}

/** The session behind the names: one generic adapter for either geometry. */
function tableOn<TCoord extends ICoord>({
  seed,
  game,
  cells,
  deal,
}: SortPositionOn<TCoord>): SortTable {
  const cellAt = (name: SortCell): TCoord => {
    const cell = cells.get(name);
    if (cell === undefined)
      throw new Error(`SortGameTestAPI: the board has no ${name}`);
    return cell;
  };
  const snapshot = () =>
    game.board.shape.coords.map((coord) => ({
      coord,
      stack: game.board.cellAt(coord) ?? null,
    }));
  let last: {
    before: ReturnType<typeof snapshot>;
    placement: { cell: TCoord; stack: ColorStack };
    events: SortEvent<TCoord>[];
  } | null = null;
  game.subscribe((event) => {
    if (
      last !== null &&
      (event.type === 'StackMerged' || event.type === 'GoalCompleted')
    ) {
      last.events.push(event);
    }
  });

  return {
    seed,
    deal,
    get boardSize() {
      return game.board.shape.size;
    },
    get score() {
      return game.state.score;
    },
    get moveCount() {
      return game.state.moveCount;
    },
    get goals() {
      return game.state.goals;
    },
    get tray() {
      return game.state.tray;
    },
    get status() {
      return game.status;
    },
    get outcome() {
      return game.outcome;
    },
    get stateIdentity() {
      return game.state;
    },
    neighboursOf: (name) => game.board.neighbours(cellAt(name)).length,
    stackOn: (name) => game.board.cellAt(cellAt(name))?.chips,
    board: () =>
      game.board.shape.coords.map((coord) => game.board.cellAt(coord)?.chips),
    comingTrays: (count) => game.state.source.fork().draw(count),
    place: (name) => {
      const cell = cellAt(name);
      last = {
        before: snapshot(),
        placement: { cell, stack: game.state.tray },
        events: [],
      };
      return game.applyMove({ cell });
    },
    preview: (name) => game.preview({ cell: cellAt(name) }).kind,
    resolutionDone: () => game.resolutionDone(),
    replay: () => {
      if (last === null) throw new Error('SortGameTestAPI: nothing was placed');
      const frames = cascadeFrames(last.before, last.placement, last.events);
      const chipsOf = (frame: ReturnType<typeof snapshot>) =>
        frame.map(
          ({ coord, stack }) => [coord.key(), stack?.chips ?? null] as const,
        );
      return {
        events: last.events.length,
        frames: frames.length,
        lastFrame: chipsOf(frames.at(-1) ?? []),
        board: chipsOf(snapshot()),
      };
    },
    summarize: (durationMs) => summarizeSortGame(game, LEVEL_ID, durationMs),
    summarizeQuit: (durationMs) =>
      summarizeSortQuit(game, LEVEL_ID, durationMs),
  };
}
