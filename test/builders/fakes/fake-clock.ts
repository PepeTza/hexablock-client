import type { IClock } from '@domain/engine/time/clock';

/** Fake of `IClock`: time stands still until the test moves it forward. */
export class FakeClock implements IClock {
  private time = 1_000;

  readonly now = (): number => this.time;

  advance(ms: number): void {
    this.time += ms;
  }
}
