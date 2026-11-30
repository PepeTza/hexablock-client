import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import {
  SortGamePresenter,
  type SortPlacementView,
  type SortStepView,
  type SortGameViewModel,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { BoardShape } from '@domain/engine/board/board-shape';
import type { IBoardGeometry } from '@domain/engine/geometry/board-geometry';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { HexGeometry } from '@domain/engine/hex/hex-geometry';
import type { FinishedGameSummary } from '@domain/progress/progress-model';
import { createSortGame } from '@domain/variants/hexa-sort/sort-game';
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

/**
 * Object Mother (Testing API): the stacks the Hexa Sort tests name, built
 * around the colour on top of the tray so a placement always does what the
 * test says.
 */
export class ColorStackMother {
  /** One chip of `color` on a chip of another colour: it joins the cascade. */
  static readonly matching = (color: number): number[] => [
    (color + 1) % TRAY.colors,
    color,
  ];

  /**
   * Nine chips of `color` on another colour: any run of that colour joining
   * it reaches ten and completes a goal (RN-23).
   */
  static readonly towerOf = (color: number): number[] => [
    (color + 1) % TRAY.colors,
    ...Array<number>(9).fill(color),
  ];

  /** A stack of another colour than `color`: it never joins the cascade. */
  static readonly otherThan = (color: number): number[] => [
    (color + 1) % TRAY.colors,
  ];
}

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

/**
 * Builder (Testing API, Clean Architecture Ch. 28 & Khorikov Ch. 3): sets up
 * a Hexa Sort game in ubiquitous language, hiding the setup, the seeded tray
 * and the finish-game stub.
 */
export class HexaSortTestBuilder {
  private readonly seed = 7;
  private goalTarget = UNREACHABLE_GOALS;
  private readonly stacks: { cell: HexCoord; chips: readonly number[] }[] = [];

  givenGoalTarget(goals: number): this {
    this.goalTarget = goals;
    return this;
  }

  /** A stack on `cell`, made from the colour on top of the first tray. */
  givenStack(cell: HexCoord, chipsFor: (trayTop: number) => number[]): this {
    this.stacks.push({ cell, chips: chipsFor(this.trayTop()) });
    return this;
  }

  /** The colour on top of the first stack the tray deals. */
  trayTop(): number {
    return this.start(
      new HexGeometry(),
      [HexCoord.ORIGIN],
      [],
    ).game.state.tray.top();
  }

  build(): HexaSortScenario<HexCoord> {
    const geometry = new HexGeometry();
    const cells = BoardShape.ofRadius(geometry, 2).coords;
    const { game, stub } = this.start(geometry, cells, this.stacks);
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
    const { game, stub } = this.start(new LineSquareGeometry(), cells, []);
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

  private start<TCoord extends ICoord>(
    geometry: IBoardGeometry<TCoord>,
    cells: readonly TCoord[],
    stacks: readonly { cell: TCoord; chips: readonly number[] }[],
  ) {
    const game = createSortGame(this.seed, {
      geometry,
      shape: BoardShape.of([...cells]),
      initialStacks: stacks,
      tray: TRAY,
      goalTarget: this.goalTarget,
    });
    return { game, stub: createFinishGameStub() };
  }
}
