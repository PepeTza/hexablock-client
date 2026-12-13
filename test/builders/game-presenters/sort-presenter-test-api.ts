import {
  SortGamePresenter,
  type SortGameViewModel,
  type SortMoveRejectionReason,
  type SortChipClick,
  type SortPlacementView,
  type SortSounds,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { SortRejectionReason } from '@domain/variants/hexa-sort/sort-game';

import {
  type TranslatingPresenter,
  TranslatingPresenterTestAPI,
} from './game-presenter-test-api';
import {
  type SortCell,
  type SortGameOverrides,
  type SortPositionOn,
  type SortStackKind,
  SortGameMother,
  UNREACHABLE_GOALS,
} from '../sort-game/sort-game-mother';

/** The level every game plays. */
export const LEVEL_ID = 'sort-01';

/** A board as the screen draws it: each cell's key and chips. */
type Drawn = readonly (readonly [string, readonly number[] | null])[];

/** One step of a cascade, by cell keys. */
interface Step {
  readonly board: Drawn;
  readonly transfer: {
    readonly from: string;
    readonly to: string;
    readonly chips: readonly number[];
  } | null;
  readonly clearedAt: string | undefined;
}

/**
 * The presenter seen without its coordinate type, which differs between the
 * hexagonal board and the square grid: cells are named as the Mother names
 * them.
 */
interface SortScreen extends TranslatingPresenter<SortRejectionReason> {
  readonly view: Omit<SortGameViewModel<ICoord>, 'board'>;
  /** The colour on top of the stack the tray dealt first. */
  readonly trayTop: number;
  /** How many chips of that colour the stack has on top. */
  readonly trayTopRun: number;
  keyOf(cell: SortCell): string;
  topRunOn(cell: SortCell): number;
  drawn(): Drawn;
  place(cell: SortCell): SortPlacementView<ICoord>;
  resolutionDone(): void;
}

/**
 * Testing API: the Hexa Sort screen's presenter (RN-06, RN-20 to RN-24,
 * CU-07). `given` records the geometry, the goal target and the stacks by
 * cell name; `when` starts the game from `SortGameMother` behind its
 * presenter, places the tray stack, shows the cascade and translates
 * rejections; `then` checks each placement, its cascade steps and the view.
 */
export class SortPresenterTestAPI extends TranslatingPresenterTestAPI<
  SortRejectionReason,
  SortScreen
> {
  private overrides: SortGameOverrides = {};
  private readonly stacks: { cell: SortCell; stack: SortStackKind }[] = [];
  private readonly placements: SortPlacementView<ICoord>[] = [];
  /** What the view gained with each placement: goals and score. */
  private readonly gains: { goals: number; points: number }[] = [];
  private trayBefore: readonly number[] | undefined;

  // GIVEN
  givenTheSquareGrid(): this {
    this.overrides = { ...this.overrides, geometry: 'square' };
    return this;
  }

  givenTheGoalTarget(goals: number): this {
    this.overrides = { ...this.overrides, goalTarget: goals };
    return this;
  }

  givenAStackOn(cell: SortCell, stack: SortStackKind): this {
    this.stacks.push({ cell, stack });
    return this;
  }

  // WHEN
  whenPlacingOn(...cells: SortCell[]): this {
    for (const cell of cells) {
      this.played((presenter) => {
        this.trayBefore ??= presenter.view.tray;
        const before = presenter.view;
        const placement = presenter.place(cell);
        this.placements.push(placement);
        this.gains.push({
          goals: presenter.view.goals - before.goals,
          points: presenter.view.score - before.score,
        });
        this.rejected(placement.kind === 'rejected' ? placement.reason : null);
      });
    }
    return this;
  }

  /** The screen finished showing the cascade (D-22). */
  whenTheCascadeWasShown(): this {
    return this.played((presenter) => presenter.resolutionDone());
  }

  // THEN
  /** How each placement ended, in order. */
  thenThePlacementsWere(...kinds: SortPlacementView<ICoord>['kind'][]): this {
    expect(this.placements.map(({ kind }) => kind)).toEqual(kinds);
    return this;
  }

  /** The placement was rejected with its reason and the English text. */
  thenThePlacementIsRejectedWith(
    reason: SortMoveRejectionReason,
    message: string,
  ): this {
    expect(this.placements.at(-1)).toEqual({
      kind: 'rejected',
      reason,
      message,
    });
    return this;
  }

  thenTheScreenShows(view: Partial<SortScreen['view']>): this {
    expect(this.presenter().view).toEqual(expect.objectContaining(view));
    return this;
  }

  thenTheTopRunOn(cell: SortCell, chips: number): this {
    expect(this.presenter().topRunOn(cell)).toBe(chips);
    return this;
  }

  /** The first step shows the tray's stack on `cell`, as it was dealt. */
  thenTheFirstStepShowsTheTrayOn(cell: SortCell): this {
    const key = this.presenter().keyOf(cell);
    const [first] = this.steps();
    expect(first?.board).toContainEqual([key, this.trayBefore]);
    expect(first?.transfer).toBeNull();
    return this;
  }

  thenTheCascadeHasSteps(count: number): this {
    expect(this.steps()).toHaveLength(count);
    return this;
  }

  thenTheCascadeHasAtLeastSteps(count: number): this {
    expect(this.steps().length).toBeGreaterThanOrEqual(count);
    return this;
  }

  /** The last step is the board the session kept. */
  thenTheLastStepIsTheBoardKept(): this {
    expect(this.steps().at(-1)?.board).toEqual(this.presenter().drawn());
    return this;
  }

  /** The second step moves the tray's colour from `from` to `to`. */
  thenTheTrayColourMoves(from: SortCell, to: SortCell, chips: number): this {
    const presenter = this.presenter();
    expect(this.steps()[1]?.transfer).toEqual({
      from: presenter.keyOf(from),
      to: presenter.keyOf(to),
      chips: Array<number>(chips).fill(presenter.trayTop),
    });
    return this;
  }

  /** Step `step` moves the tray's whole top run from `from` to `to`. */
  thenTheTrayRunMovesAt(step: number, from: SortCell, to: SortCell): this {
    const presenter = this.presenter();
    expect(this.steps()[step]).toEqual(
      expect.objectContaining({
        transfer: {
          from: presenter.keyOf(from),
          to: presenter.keyOf(to),
          chips: Array<number>(presenter.trayTopRun).fill(presenter.trayTop),
        },
        clearedAt: undefined,
      }),
    );
    return this;
  }

  /**
   * The last placement says how many goals it completed (the combo the
   * screen shows) and the points it added, the same the view gained.
   */
  thenThePlacementCompletedGoals(goals: number): this {
    this.presenter();
    const placement = this.placements.at(-1);
    expect(placement?.kind).toBe('placed');
    if (placement?.kind !== 'placed') return this;
    expect({ goals: placement.goals, points: placement.points }).toEqual(
      this.gains.at(-1),
    );
    expect(placement.goals).toBe(goals);
    return this;
  }

  /** The sounds of the last placement besides the chip clicks (RF-18). */
  thenThePlacementSounded(sounds: SortSounds): this {
    this.presenter();
    const placement = this.placements.at(-1);
    expect(placement?.kind).toBe('placed');
    if (placement?.kind !== 'placed') return this;
    expect(placement.sounds).toEqual(sounds);
    return this;
  }

  /** The clicks the transfer of step `step` plays as its chips land. */
  thenTheTransferAtClicked(step: number, ...clicks: SortChipClick[]): this {
    this.presenter();
    const placement = this.placements.at(-1);
    expect(placement?.kind).toBe('placed');
    if (placement?.kind !== 'placed') return this;
    expect(placement.steps[step]?.transfer?.clicks).toEqual(clicks);
    return this;
  }

  /** Step `step` clears the goal on `cell` and moves no chip (RN-23). */
  thenTheGoalIsClearedAt(step: number, cell: SortCell): this {
    expect(this.steps()[step]).toEqual(
      expect.objectContaining({
        transfer: null,
        clearedAt: this.presenter().keyOf(cell),
      }),
    );
    return this;
  }

  /** The cells that hold a stack on the board kept. */
  thenOnlyTheseHoldStacks(...cells: SortCell[]): this {
    const presenter = this.presenter();
    const taken = presenter
      .drawn()
      .filter(([, chips]) => chips !== null)
      .map(([key]) => key);
    expect(taken).toEqual(cells.map((cell) => presenter.keyOf(cell)));
    return this;
  }

  protected start(): SortScreen {
    const position = SortGameMother.aSortGame({
      ...this.overrides,
      stacks: this.stacks,
    });
    // The same call twice: TypeScript needs one per geometry to fix TCoord.
    return position.geometry === 'hexagonal'
      ? this.screenOf(position)
      : this.screenOf(position);
  }

  private screenOf<TCoord extends ICoord>(
    position: SortPositionOn<TCoord>,
  ): SortScreen {
    const presenter = new SortGamePresenter(
      position.game,
      LEVEL_ID,
      this.overrides.goalTarget ?? UNREACHABLE_GOALS,
      this.finishGame,
      { apply: this.applyMove(), pause: this.pauseGame() },
      this.clock,
      this.texts,
    );
    const coordOf = (cell: SortCell): TCoord => {
      const coord = position.cells.get(cell);
      if (coord === undefined) throw new Error(`No cell named ${cell}`);
      return coord;
    };
    return {
      controls: presenter.controls,
      get view() {
        return presenter.view;
      },
      trayTop: position.deal.first.top(),
      trayTopRun: position.deal.first.topRun(),
      keyOf: (cell) => coordOf(cell).key(),
      topRunOn: (cell) =>
        presenter.view.board.find(
          ({ coord }) => coord.key() === coordOf(cell).key(),
        )?.topRun ?? 0,
      drawn: () => drawnOf(presenter.view.board),
      place: (cell) => presenter.place(coordOf(cell)),
      resolutionDone: () => presenter.resolutionDone(),
      onFinished: (listener) => presenter.onFinished(listener),
      retryFinish: () => presenter.retryFinish(),
      rejectionMessage: (reason) => presenter.rejectionMessage(reason),
    };
  }

  private steps(): readonly Step[] {
    const placement = this.placements.at(-1);
    expect(placement?.kind).toBe('placed');
    if (placement?.kind !== 'placed') return [];
    return placement.steps.map(({ board, transfer, clearedAt }) => ({
      board: drawnOf(board),
      clearedAt: clearedAt?.key(),
      transfer:
        transfer === null
          ? null
          : {
              from: transfer.from.key(),
              to: transfer.to.key(),
              chips: transfer.chips,
            },
    }));
  }
}

function drawnOf(
  board: readonly {
    readonly coord: ICoord;
    readonly chips: readonly number[] | null;
  }[],
): Drawn {
  return board.map(({ coord, chips }) => [coord.key(), chips]);
}
