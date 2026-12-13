import {
  resolveCarouselSwipe,
  stepCarouselIndex,
} from '@adapters/presentation/main-menu/main-menu-presenter';
import type { CarouselStep } from '@adapters/presentation/main-menu/main-menu-view-model';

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

  /** A horizontal drag of `dx` points, with the default threshold. */
  whenThePlayerSwipes(dx: number): this {
    this.swipeStep = resolveCarouselSwipe(dx);
    return this;
  }

  // THEN
  thenTheCardShownIs(index: number): this {
    expect(this.reached).toBe(index);
    return this;
  }

  /** `1` is the next card, `-1` the previous one and `0` no change. */
  thenTheSwipeSteps(step: CarouselStep | 0): this {
    expect(this.swipeStep).toBe(step);
    return this;
  }
}
