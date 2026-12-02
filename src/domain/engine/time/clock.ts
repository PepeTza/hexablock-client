/**
 * Port (DIP): where the time comes from, in milliseconds from any origin.
 * The domain measures game time with it (`PlayClock`, RN-07) and never
 * reads the system clock itself; the composition root gives it the wall or
 * the monotonic clock, and tests a fake one they move by hand.
 */
export interface IClock {
  now(): number;
}
