/**
 * Object Mother (test data): the times a clock can show, in milliseconds.
 * `aTimeAdvance` is the neutral actor; the other one is a time that does not
 * fit in 32 bits, as the wall clock does since 1970.
 */
export class ClockTimeMother {
  /** How far a fake clock moves from its first reading. */
  static aTimeAdvance(): number {
    return 5_000;
  }

  /** A movement of the clock that carries it beyond 32 bits. */
  static aTimeAdvanceBeyondThirtyTwoBits(): number {
    return 2 ** 32 + 7;
  }
}
