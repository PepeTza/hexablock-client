import type { Direction } from '@domain/engine/geometry/direction';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import {
  DEFAULT_MIN_SWIPE_DISTANCE,
  resolveHexSwipeDirection,
} from '@adapters/presentation/hexa-merge/hex-swipe-direction';

/** A hex direction by its name, as the tests write it. */
export type DirectionName = keyof typeof HexDirection;

/** Longer than any minimum distance the tests use. */
const A_LONG_SWIPE = 80;

/**
 * Testing API: a drag on the Hexa Merge board read as a hex direction
 * (`resolveHexSwipeDirection`, D-21). `given` records the minimum distance
 * the screen asks for; `when` resolves a drag, by its angle and length or
 * by its vector; `then` checks the direction chosen, none, or the refusal.
 */
export class HexSwipeTestAPI {
  private minDistance: number | undefined;
  private ran = false;
  private direction: Direction | null | undefined;
  private failure: unknown;

  givenAMinimumDistanceOf(distance: number): this {
    this.minDistance = distance;
    return this;
  }

  /** A swipe at `angleDeg` (0° is east, clockwise on screen, y down). */
  whenThePlayerSwipesAt(angleDeg: number, distance = A_LONG_SWIPE): this {
    const radians = (angleDeg * Math.PI) / 180;
    return this.whenThePlayerDragsBy(
      Math.cos(radians) * distance,
      Math.sin(radians) * distance,
    );
  }

  /** A drag to the east, one pixel shorter than the default minimum. */
  whenThePlayerDragsJustShortOfTheMinimum(): this {
    return this.whenThePlayerDragsBy(DEFAULT_MIN_SWIPE_DISTANCE - 1, 0);
  }

  whenThePlayerDragsBy(dx: number, dy: number): this {
    this.direction = undefined;
    this.failure = undefined;
    try {
      this.direction = resolveHexSwipeDirection(dx, dy, this.minDistance);
    } catch (error: unknown) {
      this.failure = error;
    }
    this.ran = true;
    return this;
  }

  thenTheDirectionIs(name: DirectionName): this {
    this.ensureResolved();
    expect(this.direction).toBe(HexDirection[name]);
    return this;
  }

  thenNoDirectionIsChosen(): this {
    this.ensureResolved();
    expect(this.direction).toBeNull();
    return this;
  }

  thenItIsRefusedWith(type: new (...args: never[]) => Error): this {
    this.ensureRan();
    expect(this.failure).toBeInstanceOf(type);
    return this;
  }

  /** The drag was resolved: an error no test expected fails, and Jest shows it. */
  private ensureResolved(): void {
    this.ensureRan();
    expect(this.failure).toBeUndefined();
  }

  private ensureRan(): void {
    if (!this.ran) {
      throw new Error('HexSwipeTestAPI: call a when… method');
    }
  }
}
