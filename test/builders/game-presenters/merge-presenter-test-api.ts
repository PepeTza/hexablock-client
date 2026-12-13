import type { FinishingPresenter } from './game-presenter-test-api';
import { GamePresenterTestAPI } from './game-presenter-test-api';
import {
  MergeGamePresenter,
  type MergeGameCommands,
  type MergeGameViewModel,
  type MergeTileTravel,
} from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { Direction } from '@domain/engine/geometry/direction';
import type { ICoord } from '@domain/engine/geometry/coord';
import { HexDirection } from '@domain/engine/hex/hex-geometry';

import {
  MergeGameMother,
  type MergeGameOverrides,
  type TileAt,
} from '../merge-game/merge-game-mother';
import { MergeLineMother } from '../merge-game/merge-line-mother';

/** What the screen shows after an action, without the board. */
type Counters = Omit<MergeGameViewModel<ICoord>, 'board'>;

/** The merge feedback the screen plays: combo count and sound level. */
type Feedback = Readonly<{ combo: number; sound: number }>;

/** A tile's travel in a slide, as `[from key, to key, value]`. */
type Travel = readonly [string, string, number];

/**
 * The presenter seen without its coordinate type, which differs between the
 * hexagonal game and the square line; `east` is the way to slide on each.
 */
interface MergeScreen extends FinishingPresenter {
  readonly view: MergeGameViewModel<ICoord>;
  readonly lastMergedCells: readonly ICoord[];
  readonly lastMergeFeedback: Feedback;
  slide(direction: Direction): boolean;
  slideWithMotion(
    direction: Direction,
  ): readonly MergeTileTravel<ICoord>[] | null;
  undo(): boolean;
}

/** The square line's length: three cells, as the hexagonal row it mirrors. */
const SQUARE_LINE_LENGTH = 3;

/**
 * Testing API: the Hexa Merge screen's presenter (RN-14 to RN-19, CU-07).
 * `given` records the seed, the tiles, the fixed position one move from
 * defeat or the square line; `when` starts the game from `MergeGameMother`
 * (or `MergeLineMother` on the square line) behind its presenter, slides
 * east and undoes, recording each answer and feedback; `then` checks the
 * view, the travel of the tiles, the feedback and the finished game.
 */
export class MergePresenterTestAPI extends GamePresenterTestAPI<MergeScreen> {
  private overrides: MergeGameOverrides = {};
  private position: 'any' | 'one move from defeat' | 'square line' = 'any';
  private east: Direction = HexDirection.EAST;
  private readonly answers: boolean[] = [];
  private readonly feedback: Feedback[] = [];
  private travel: readonly Travel[] | null | undefined;

  // GIVEN
  givenTheSeed(seed: number): this {
    this.overrides = { ...this.overrides, seed };
    return this;
  }

  givenTheTiles(...tiles: TileAt[]): this {
    this.overrides = { ...this.overrides, tiles };
    return this;
  }

  /** Only `(1, 0)` is empty: sliding east leaves no move. */
  givenOneMoveFromDefeat(): this {
    this.position = 'one move from defeat';
    return this;
  }

  /** Two 2s at the near end of a line of square cells: no hexagon. */
  givenASquareLine(): this {
    this.position = 'square line';
    return this;
  }

  // WHEN
  whenSlidingEast(times = 1): this {
    for (let slide = 0; slide < times; slide++) {
      this.played((presenter) => {
        this.answers.push(presenter.slide(this.east));
        this.feedback.push(presenter.lastMergeFeedback);
        presenter.resolutionDone();
      });
    }
    return this;
  }

  /** Slides east while the screen is still showing the last move. */
  whenSlidingEastBeforeTheResolutionIsShown(): this {
    return this.played((presenter) => {
      this.answers.push(presenter.slide(this.east));
      this.feedback.push(presenter.lastMergeFeedback);
    });
  }

  /** Slides east asking where each tile travels, for the animation. */
  whenSlidingEastWithMotion(): this {
    return this.played((presenter) => {
      this.travel =
        presenter
          .slideWithMotion(this.east)
          ?.map(({ from, to, value }) => [from.key(), to.key(), value]) ?? null;
      presenter.resolutionDone();
    });
  }

  whenUndoing(times = 1): this {
    for (let undo = 0; undo < times; undo++) {
      this.played((presenter) => {
        this.answers.push(presenter.undo());
        this.feedback.push(presenter.lastMergeFeedback);
      });
    }
    return this;
  }

  // THEN
  /** What each slide or undo answered, in order. */
  thenTheAnswersWere(...answers: boolean[]): this {
    this.presenter();
    expect(this.answers).toEqual(answers);
    return this;
  }

  thenTheScreenShows(counters: Partial<Counters>): this {
    expect(this.presenter().view).toEqual(expect.objectContaining(counters));
    return this;
  }

  thenTheBoardHasCells(count: number): this {
    expect(this.presenter().view.board).toHaveLength(count);
    return this;
  }

  /** The value on the cell `[q, r]` (or `[x, y]` on the square line). */
  thenTheTileAt(q: number, r: number, value: number | null): this {
    const cell = this.presenter().view.board.find(
      ({ coord }) => coord.key() === `${q},${r}`,
    );
    expect(cell).toBeDefined();
    expect(cell?.value).toBe(value);
    return this;
  }

  thenTheTilesTravel(...travel: Travel[]): this {
    this.presenter();
    expect(this.travel).toEqual(travel);
    return this;
  }

  thenTheMergedCellsAre(count: number): this {
    expect(this.presenter().lastMergedCells).toHaveLength(count);
    return this;
  }

  /** The feedback after each slide or undo, in order. */
  thenTheFeedbackWas(...feedback: Feedback[]): this {
    this.presenter();
    expect(this.feedback).toEqual(feedback);
    return this;
  }

  private moves(): MergeGameCommands {
    return {
      apply: this.applyMove(),
      undo: this.undoMove(),
      pause: this.pauseGame(),
    };
  }

  protected start(): MergeScreen {
    if (this.position !== 'any' && this.overrides.tiles !== undefined) {
      throw new Error(`The ${this.position} has its own tiles`);
    }
    if (this.position === 'square line') {
      if (this.overrides.seed !== undefined) {
        throw new Error('The square line has its own seed');
      }
      const line = MergeLineMother.aNumberLine({
        geometry: 'square',
        length: SQUARE_LINE_LENGTH,
      });
      if (line.geometry !== 'square') throw new Error('Expected a square line');
      this.east = line.towardsTheFarEnd;
      return new MergeGamePresenter(
        line.game,
        this.finishGame,
        this.moves(),
        this.clock,
      );
    }
    const game =
      this.position === 'one move from defeat'
        ? MergeGameMother.oneMoveFromDefeat(this.overrides)
        : MergeGameMother.aMergeGame(this.overrides);
    return new MergeGamePresenter(
      game,
      this.finishGame,
      this.moves(),
      this.clock,
    );
  }
}
