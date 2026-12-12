import type { ScreenBox } from '@adapters/presentation/board/board-layout';

/** The screens the portrait layout must fit (RNF-07). */
export type ScreenKind = 'small-phone' | 'large-phone' | 'tablet';

/** Every screen kind, smallest first, for the tests that run on each. */
export const SCREEN_KINDS: readonly ScreenKind[] = [
  'small-phone',
  'large-phone',
  'tablet',
];

/**
 * Object Mother (test data): a screen in density-independent pixels, from a
 * small phone to a tablet (RNF-07). Every actor is static and goes through
 * `build`, which refuses a screen with no size.
 */
export class ScreenMother {
  static aSmallPhone(): ScreenBox {
    return ScreenMother.build(320, 568);
  }

  static aLargePhone(): ScreenBox {
    return ScreenMother.build(412, 915);
  }

  static aTablet(): ScreenBox {
    return ScreenMother.build(800, 1280);
  }

  static of(kind: ScreenKind): ScreenBox {
    if (kind === 'small-phone') return ScreenMother.aSmallPhone();
    if (kind === 'large-phone') return ScreenMother.aLargePhone();
    return ScreenMother.aTablet();
  }

  private static build(width: number, height: number): ScreenBox {
    if (!(width > 0) || !(height > 0)) {
      throw new Error('ScreenMother: refused a screen with no size');
    }
    return { width, height };
  }
}
