import type { FinishingPresenter } from './game-presenter-test-api';
import { GamePresenterTestAPI } from './game-presenter-test-api';
import {
  MergeGamePresenter,
  type MergeGameCommands,
  type MergeGameViewModel,
  type MergeSlide,
  type MergeSounds,
} from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { AudioEffectCue } from '@application/ports/audio-player';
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

/** The merge feedback the screen plays: combo count and the combo's piano note. */
type Feedback = Readonly<{ combo: number; note: AudioEffectCue | null }>;

/** A tile's travel in a slide, as `[from key, to key, value]`. */
type Travel = readonly [string, string, number];

/**
 * The presenter seen without its coordinate type, which differs between the
 * hexagonal game and the square line; `east` is the way to slide on each.
 */
interface MergeScreen extends FinishingPresenter {
  readonly view: MergeGameViewModel<ICoord>;
  slide(direction: Direction): MergeSlide<ICoord> | null;
  undo(): boolean;
}

/** The square line's length: three cells, as the hexagonal row it mirrors. */
const SQUARE_LINE_LENGTH = 3;

/**
 * Testing API: the Hexa Merge screen's presenter (RN-14 to RN-19, CU-07).
 * `given` records the seed, the tiles, the fixed position one move from
 * defeat or the square line; `when` starts the game from `MergeGameMother`
 * (or `MergeLineMother` on the square line) behind its presenter, slides
 * east and undoes, recording each answer and what each slide returned;
 * `then` checks the view, the travel of the tiles, the feedback, the record
 * and the finished game.
 */
export class MergePresenterTestAPI extends GamePresenterTestAPI<MergeScreen> {
  private overrides: MergeGameOverrides = {};
  private position: 'any' | 'one move from defeat' | 'square line' = 'any';
  private east: Direction = HexDirection.EAST;
  private highScore: number | null = null;
  private readonly answers: boolean[] = [];
  private readonly slides: (MergeSlide<ICoord> | null)[] = [];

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

  /** The high score saved before this game started. */
  givenTheSavedHighScoreIs(highScore: number): this {
    this.highScore = highScore;
    return this;
  }

  // WHEN
  whenSlidingEast(times = 1): this {
    for (let slide = 0; slide < times; slide++) {
      this.played((presenter) => {
        this.recordSlide(presenter.slide(this.east));
        presenter.resolutionDone();
      });
    }
    return this;
  }

  /** Slides east while the screen is still showing the last move. */
  whenSlidingEastBeforeTheResolutionIsShown(): this {
    return this.played((presenter) =>
      this.recordSlide(presenter.slide(this.east)),
    );
  }

  whenUndoing(times = 1): this {
    for (let undo = 0; undo < times; undo++) {
      this.played((presenter) => {
        this.answers.push(presenter.undo());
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

  /** Where every tile of the last slide went, for the animation. */
  thenTheTilesTravel(...travel: Travel[]): this {
    expect(
      this.lastSlide().travels.map(({ from, to, value }) => [
        from.key(),
        to.key(),
        value,
      ]),
    ).toEqual(travel);
    return this;
  }

  thenTheMergedCellsAre(count: number): this {
    expect(this.lastSlide().merged).toHaveLength(count);
    return this;
  }

  /** The points the last slide added, as the screen shows them. */
  thenTheLastSlideScored(points: number): this {
    expect(this.lastSlide().points).toBe(points);
    return this;
  }

  /** The sounds the last slide asks the screen to play. */
  thenTheLastSlideSounded(sounds: MergeSounds): this {
    expect(this.lastSlide().sounds).toEqual(sounds);
    return this;
  }

  /** The feedback of each applied slide, in order. */
  thenTheFeedbackWas(...feedback: Feedback[]): this {
    this.presenter();
    expect(
      this.slides.flatMap((slide) =>
        slide === null
          ? []
          : [{ combo: slide.combo, note: slide.sounds.combo }],
      ),
    ).toEqual(feedback);
    return this;
  }

  /** Which slides announced a new record, in order. */
  thenTheRecordWasAnnouncedOn(...announced: boolean[]): this {
    this.presenter();
    expect(this.slides.map((slide) => slide?.newRecord)).toEqual(announced);
    return this;
  }

  private recordSlide(slide: MergeSlide<ICoord> | null): void {
    this.answers.push(slide !== null);
    this.slides.push(slide);
  }

  private lastSlide(): MergeSlide<ICoord> {
    this.presenter();
    const slide = this.slides.at(-1);
    if (slide === undefined || slide === null) {
      throw new Error('The last slide was not applied');
    }
    return slide;
  }

  private moves<TCoord extends ICoord>(): MergeGameCommands<TCoord> {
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
        this.highScore,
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
      this.highScore,
    );
  }
}
