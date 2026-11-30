import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import {
  SortGamePresenter,
  type SortPlacementView,
  type SortStepView,
  type SortGameViewModel,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { MoveResult } from '@domain/engine/game/session-states';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { GameOutcome } from '@domain/engine/events/domain-event';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import { createHexSortGame } from '@domain/variants/hexa-sort/hex-sort-game';
import {
  createSortGame,
  summarizeSortGame,
  type SortGameState,
} from '@domain/variants/hexa-sort/sort-game';
import { DEFAULT_CLEAR_AT } from '@domain/variants/hexa-sort/sort-rules';
import type { SortTrayConfig } from '@domain/variants/hexa-sort/sort-stack-source';
import { LineSquareGeometry, SquareCoord } from './square-geometry';
import { createFinishGameStub } from './use-case-test-builder';

const TRAY: SortTrayConfig = {
  colors: 4,
  minHeight: 2,
  maxHeight: 5,
  maxColorsPerStack: 2,
};
const LEVEL_ID = 'sort-level-1';
/** Far above any test game, so only the tests about the end reach it. */
const UNREACHABLE_GOALS = 99;
const DEFAULT_RADIUS = 2;
/** Seeds searched for a tray that deals a two-colour stack first. */
const SEEDS_TO_SEARCH = 1000;

/**
 * Object Mother (Testing API): the stacks the Hexa Sort tests name, built
 * around the colour on top of the tray so a placement always does what the
 * test says. `colors` is the level's colour count, never assumed.
 */
export class ColorStackMother {
  /** One chip of `color` on a chip of another colour: it joins the cascade. */
  static readonly matching = (color: number, colors: number): number[] => [
    (color + 1) % colors,
    color,
  ];

  /**
   * A run of `color` one chip short of a goal, on another colour: any run of
   * that colour joining it completes a goal (RN-23), and it always wins the
   * transfer because a tray run is shorter.
   */
  static readonly towerOf = (color: number, colors: number): number[] => [
    (color + 1) % colors,
    ...Array<number>(DEFAULT_CLEAR_AT - 1).fill(color),
  ];

  /** A stack of another colour than `color`: it never joins the cascade. */
  static readonly otherThan = (color: number, colors: number): number[] => [
    (color + 1) % colors,
  ];

  /** Two chips of another colour than `color`. */
  static readonly twoOtherThan = (color: number, colors: number): number[] => [
    (color + 1) % colors,
    (color + 1) % colors,
  ];
}

/** The first two stacks the seeded tray deals, and the tray's config. */
interface TrayDeal {
  readonly first: ColorStack;
  readonly second: ColorStack;
  readonly colors: number;
  readonly minHeight: number;
}

type StackChips =
  readonly number[] | ((trayTop: number, colors: number) => number[]);
type StacksFor = (
  deal: TrayDeal,
) => readonly { cell: HexCoord; chips: readonly number[] }[];

/** The cascade steps of a placement, or none when it was rejected. */
export function stepsOf<TCoord extends ICoord>(
  placement: SortPlacementView<TCoord>,
): readonly SortStepView<TCoord>[] {
  return placement.kind === 'placed' ? placement.steps : [];
}

/** Testing API handle for a Hexa Sort session behind its presenter. */
export class HexaSortScenario<TCoord extends ICoord> {
  constructor(
    private readonly presenter: SortGamePresenter<TCoord>,
    private readonly calls: readonly FinishedGameSummary[],
  ) {}

  get view(): SortGameViewModel<TCoord> {
    return this.presenter.view;
  }

  /** The level every scenario plays. */
  get levelId(): string {
    return LEVEL_ID;
  }

  whenPlacing(cell: TCoord): SortPlacementView<TCoord> {
    return this.presenter.place(cell);
  }

  whenTheCascadeWasShown(): void {
    this.presenter.resolutionDone();
  }

  whenFinishing(): Promise<Either<Error, FinishGameOutput>> | null {
    return this.presenter.finishIfOver();
  }

  /** Every summary handed to `FinishGameUseCase`. */
  finishedGames(): readonly FinishedGameSummary[] {
    return this.calls;
  }
}

type HexSortSession = ReturnType<typeof createHexSortGame>;

/** Testing API handle for a hexagonal Hexa Sort session (domain level). */
export class SortGameScenario {
  constructor(
    private readonly game: HexSortSession,
    private readonly deal: TrayDeal,
  ) {}

  /** The first stack the tray dealt, the one the first move places. */
  get firstTray(): ColorStack {
    return this.deal.first;
  }

  /** The stack the tray deals after the first one. */
  get nextTray(): ColorStack {
    return this.deal.second;
  }

  get colors(): number {
    return this.deal.colors;
  }

  /** The lowest stack the tray can deal (the level's `minHeight`). */
  get minTrayHeight(): number {
    return this.deal.minHeight;
  }

  get state(): SortGameState {
    return this.game.state;
  }

  get status(): string {
    return this.game.status;
  }

  get outcome(): GameOutcome | null {
    return this.game.outcome;
  }

  get boardSize(): number {
    return this.game.board.shape.size;
  }

  /** The chips on `cell`, bottom to top, or `undefined` when it is empty. */
  stackOn(cell: HexCoord): readonly number[] | undefined {
    return this.game.board.cellAt(cell)?.chips;
  }

  isEmpty(cell: HexCoord): boolean {
    return this.game.board.isEmpty(cell);
  }

  whenPlacing(cell: HexCoord): MoveResult {
    return this.game.applyMove({ cell });
  }

  whenTheCascadeWasShown(): void {
    this.game.resolutionDone();
  }

  whenSummarizing(levelId: string, durationMs: number) {
    return summarizeSortGame(this.game, levelId, durationMs);
  }
}

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * a Hexa Sort game in ubiquitous language, hiding the setup, the seeded tray
 * and the finish-game stub. `build()` plays it behind its presenter,
 * `buildGame()` as the domain session.
 */
export class HexaSortTestBuilder {
  private seed = 7;
  private twoColourTray = false;
  private radius = DEFAULT_RADIUS;
  private goalTarget = UNREACHABLE_GOALS;
  private tray: SortTrayConfig = TRAY;
  private seedGiven = false;
  private readonly blocked: HexCoord[] = [];
  private readonly stacks: StacksFor[] = [];

  givenSeed(seed: number): this {
    this.seed = seed;
    this.seedGiven = true;
    return this;
  }

  /**
   * A seed whose first tray stack has two colours. The builder searches the
   * seed, so it cannot be combined with `givenSeed`.
   */
  givenATwoColourTray(): this {
    this.twoColourTray = true;
    return this;
  }

  /** The tray of the level: colours and stack heights (level spec §6). */
  givenTray(tray: SortTrayConfig): this {
    this.tray = tray;
    return this;
  }

  givenRadius(radius: number): this {
    this.radius = radius;
    return this;
  }

  givenGoalTarget(goals: number): this {
    this.goalTarget = goals;
    return this;
  }

  givenBlocked(...cells: HexCoord[]): this {
    this.blocked.push(...cells);
    return this;
  }

  /**
   * A stack on `cell`: given chips, or made from the colour on top of the
   * first tray stack.
   */
  givenStack(cell: HexCoord, chips: StackChips): this {
    this.stacks.push(({ first, colors }) => [
      {
        cell,
        chips: typeof chips === 'function' ? chips(first.top(), colors) : chips,
      },
    ]);
    return this;
  }

  /** A tower the first tray stack's top run completes (RN-23). */
  givenTowerForTheTray(cell: HexCoord): this {
    return this.givenStack(cell, ColorStackMother.towerOf);
  }

  /** A tower the second tray stack's top run completes. */
  givenTowerForTheNextTray(cell: HexCoord): this {
    this.stacks.push(({ second, colors }) => [
      { cell, chips: ColorStackMother.towerOf(second.top(), colors) },
    ]);
    return this;
  }

  /**
   * A stack that completes a goal with what the first tray stack has left
   * once its top run moved away: it needs a two-colour tray.
   */
  givenTowerForTheRestOfTheTray(cell: HexCoord): this {
    this.stacks.push(({ first, colors }) => {
      const rest = first.withoutTopRun();
      if (rest === null) throw new Error('The tray needs two colours');
      return [
        {
          cell,
          chips: [
            (rest.top() + 1) % colors,
            ...Array<number>(DEFAULT_CLEAR_AT - rest.topRun()).fill(rest.top()),
          ],
        },
      ];
    });
    return this;
  }

  /**
   * A stack on every cell but `free` and `skip`, each topped by a colour
   * other than the tray's, so placing the tray on `free` moves nothing.
   */
  givenEveryCellFilledBut(
    free: HexCoord,
    skip: readonly HexCoord[] = [],
  ): this {
    const left = [free, ...skip].map((cell) => cell.key());
    this.stacks.push(({ first, colors }) =>
      BoardShape.ofRadius(new HexGeometry(), this.radius)
        .coords.filter((cell) => !left.includes(cell.key()))
        .map((cell) => ({
          cell,
          chips: ColorStackMother.otherThan(first.top(), colors),
        })),
    );
    return this;
  }

  /** The colour on top of the first stack the tray deals. */
  trayTop(): number {
    return this.dealOf(this.resolvedSeed()).first.top();
  }

  build(): HexaSortScenario<HexCoord> {
    const geometry = new HexGeometry();
    const cells = BoardShape.ofRadius(geometry, this.radius).coords;
    const seed = this.resolvedSeed();
    const stacks = this.stacksFor(this.dealOf(seed));
    const { game, stub } = this.start(seed, geometry, cells, stacks);
    return new HexaSortScenario(
      new SortGamePresenter(
        game,
        LEVEL_ID,
        this.goalTarget,
        stub.finishGame,
        () => 0,
      ),
      stub.calls,
    );
  }

  /** The same game on a row of square cells: no hexagon involved. */
  buildOnASquareRow(length: number): HexaSortScenario<SquareCoord> {
    const cells = Array.from({ length }, (_, x) => new SquareCoord(x, 0));
    const { game, stub } = this.start(
      this.resolvedSeed(),
      new LineSquareGeometry(),
      cells,
      [],
    );
    return new HexaSortScenario(
      new SortGamePresenter(
        game,
        LEVEL_ID,
        this.goalTarget,
        stub.finishGame,
        () => 0,
      ),
      stub.calls,
    );
  }

  /** The domain session itself, on a hexagonal board of the given radius. */
  buildGame(): SortGameScenario {
    const seed = this.resolvedSeed();
    const deal = this.dealOf(seed);
    const game = createHexSortGame(seed, {
      radius: this.radius,
      blocked: this.blocked,
      initialStacks: this.stacksFor(deal),
      tray: this.tray,
      goalTarget: this.goalTarget,
    });
    return new SortGameScenario(game, deal);
  }

  private stacksFor(deal: TrayDeal) {
    return this.stacks.flatMap((stacksFor) => stacksFor(deal));
  }

  private resolvedSeed(): number {
    if (!this.twoColourTray) return this.seed;
    if (this.seedGiven) {
      throw new Error('givenATwoColourTray searches the seed: drop givenSeed');
    }
    for (let seed = 1; seed < SEEDS_TO_SEARCH; seed++) {
      if (this.dealOf(seed).first.withoutTopRun() !== null) return seed;
    }
    throw new Error('No seed deals a two-colour stack first');
  }

  /** The tray depends only on the seed and its config, never the board. */
  private dealOf(seed: number): TrayDeal {
    const game = createHexSortGame(seed, {
      tray: this.tray,
      goalTarget: UNREACHABLE_GOALS,
    });
    const [second] = game.state.source.fork().draw(1);
    if (second === undefined) {
      throw new Error('The tray always deals a next stack');
    }
    return {
      first: game.state.tray,
      second,
      colors: this.tray.colors,
      minHeight: this.tray.minHeight,
    };
  }

  private start<TCoord extends ICoord>(
    seed: number,
    geometry: IBoardGeometry<TCoord>,
    cells: readonly TCoord[],
    stacks: readonly { cell: TCoord; chips: readonly number[] }[],
  ) {
    const game = createSortGame(seed, {
      geometry,
      shape: BoardShape.of([...cells]),
      initialStacks: stacks,
      tray: this.tray,
      goalTarget: this.goalTarget,
    });
    return { game, stub: createFinishGameStub() };
  }
}
