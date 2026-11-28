import type { IMergeable } from '../../engine/board/mergeable';

/**
 * Value object: an immutable numbered tile in Hexa Merge.
 *
 * Every tile holds a positive power of two (2, 4, 8, ..., 2048, ...),
 * preserving the domain-model invariant.
 */
export class Tile implements IMergeable<Tile> {
  readonly value: number;

  constructor(value: number) {
    if (!isPowerOfTwo(value)) {
      throw new RangeError(`Tile value must be a power of two >= 2: ${value}`);
    }
    this.value = value;
  }

  equals(other: Tile): boolean {
    return this.value === other.value;
  }

  /** Two numbered tiles can merge when they hold the same value (RN-27). */
  canMergeWith(other: Tile): boolean {
    return this.equals(other);
  }

  /** Merges two equal tiles into one of double value (RN-27). */
  mergeWith(other: Tile): Tile {
    if (!this.canMergeWith(other)) {
      throw new RangeError(
        `Cannot merge unequal tiles: ${this.value} and ${other.value}`,
      );
    }
    return this.doubled();
  }

  /** The new tile that two equal tiles merge into (RN-27). */
  doubled(): Tile {
    return new Tile(this.value * 2);
  }
}

function isPowerOfTwo(value: number): boolean {
  if (!Number.isSafeInteger(value) || value < 2) {
    return false;
  }
  let remaining = value;
  while (remaining > 1 && remaining % 2 === 0) {
    remaining /= 2;
  }
  return remaining === 1;
}
