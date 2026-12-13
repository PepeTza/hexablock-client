import {
  DEFAULT_SWIPE_THRESHOLD,
  resolveCarouselSwipe,
  stepCarouselIndex,
} from '@adapters/presentation/main-menu/main-menu-presenter';
import type { CarouselStep } from '@adapters/presentation/main-menu/main-menu-view-model';

/** Which way the finger moves across the carousel. */
export type SwipeDirection = 'left' | 'right';

/** How far it moves, against the default threshold. */
export type SwipeDistance = 'past-the-threshold' | 'at-the-threshold' | 'short';

const DISTANCES: Readonly<Record<SwipeDistance, number>> = {
  'past-the-threshold': DEFAULT_SWIPE_THRESHOLD + 10,
  'at-the-threshold': DEFAULT_SWIPE_THRESHOLD,
  short: DEFAULT_SWIPE_THRESHOLD / 2,
};

/**
 * Testing API: the main menu's carousel helpers, which only the menu view
 * calls (#117). `given` records how many cards there are and which one is
 * shown; `when` steps or swipes; `then` checks the card shown or the step a
 * swipe gives.
 */
export class MenuCarouselTestAPI {
  private cards = 4;
  private shown = 0;
  private reached: number | undefined;
  private swipeStep: CarouselStep | 0 | undefined;

  // GIVEN
  givenACarouselOf(cards: number): this {
    this.cards = cards;
    return this;
  }

  givenTheCardShownIs(index: number): this {
    this.shown = index;
    return this;
  }

  // WHEN
  whenThePlayerSteps(step: CarouselStep): this {
    this.reached = stepCarouselIndex(this.shown, this.cards, step);
    return this;
  }

  /** A horizontal drag, measured against the default threshold. */
  whenThePlayerSwipes(
    direction: SwipeDirection,
    distance: SwipeDistance,
  ): this {
    const dx = DISTANCES[distance];
    this.swipeStep = resolveCarouselSwipe(direction === 'left' ? -dx : dx);
    return this;
  }

  // THEN
  thenTheCardShownIs(index: number): this {
    expect(this.reached).toBeDefined();
    expect(this.reached).toBe(index);
    return this;
  }

  /** `1` is the next card, `-1` the previous one and `0` no change. */
  thenTheSwipeSteps(step: CarouselStep | 0): this {
    expect(this.swipeStep).toBeDefined();
    expect(this.swipeStep).toBe(step);
    return this;
  }
}
