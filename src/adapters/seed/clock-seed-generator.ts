import type { ISeedGenerator } from '@application/ports/seed-config-repository';
import type { IClock } from '@domain/engine/time/clock';

/**
 * Adapter: draws the seed of a random game from the time of an injected
 * clock, as an unsigned 32-bit integer (RN-05). Two games started at
 * different moments get different seeds, and a fake clock makes it
 * deterministic in tests.
 */
export class ClockSeedGenerator implements ISeedGenerator {
  constructor(private readonly clock: IClock) {}

  generate(): number {
    return this.clock.now() >>> 0;
  }
}
