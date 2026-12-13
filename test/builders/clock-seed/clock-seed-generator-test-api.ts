import { ClockSeedGenerator } from '@adapters/seed/clock-seed-generator';

import { FakeClock } from '../fakes/fake-clock';

const UINT32_LIMIT = 2 ** 32;

/**
 * Testing API: the seed drawn from the clock (RN-05). `given` moves the fake
 * clock; `when` draws a seed with `ClockSeedGenerator`; `then` checks it.
 */
export class ClockSeedGeneratorTestAPI {
  private readonly clock = new FakeClock();
  private readonly generator = new ClockSeedGenerator(this.clock);
  private readonly seeds: number[] = [];
  private readonly times: number[] = [];

  givenTheClockAdvancedBy(ms: number): this {
    this.clock.advance(ms);
    return this;
  }

  whenAGameStarts(): this {
    this.times.push(this.clock.now());
    this.seeds.push(this.generator.generate());
    return this;
  }

  thenTheSeedIsTheClockTime(): this {
    expect(this.seeds).toEqual(this.times);
    return this;
  }

  thenTheSeedFitsInThirtyTwoBitsWithoutASign(): this {
    for (const seed of this.seeds) {
      expect(Number.isInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
      expect(seed).toBeLessThan(UINT32_LIMIT);
    }
    return this;
  }

  thenTheSeedIsTheClockTimeModuloThirtyTwoBits(): this {
    expect(this.seeds).toEqual(this.times.map((time) => time % UINT32_LIMIT));
    return this;
  }
}
