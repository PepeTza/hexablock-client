import { sortChipFlightWindow } from '@frameworks/ui/layout/sort-chip-flight';

/** A stack taller than any the board builds, to check the windows still fit. */
const TALL_STACK = 12;

interface FlightWindow {
  readonly start: number;
  readonly end: number;
}

/**
 * Testing API: when each chip of a stack takes off and lands, as a share of
 * the whole flight (`sortChipFlightWindow`), which only the Sort screen
 * calls. `given` records the stack size; `when` plans every chip; `then`
 * checks the windows.
 */
export class SortChipFlightTestAPI {
  private chipCount = 0;
  private windows: readonly FlightWindow[] | undefined;

  givenAStackOf(chipCount: number): this {
    this.chipCount = chipCount;
    return this;
  }

  givenATallStack(): this {
    this.chipCount = TALL_STACK;
    return this;
  }

  whenEveryChipFlightIsPlanned(): this {
    this.windows = Array.from({ length: this.chipCount }, (_, index) =>
      sortChipFlightWindow(index, this.chipCount),
    );
    return this;
  }

  thenTheFirstChipTakesOffAtZeroAndTheLastLandsAtOne(): this {
    const windows = this.planned();
    expect(windows[0]?.start).toBe(0);
    expect(windows[windows.length - 1]?.end).toBe(1);
    return this;
  }

  /** Each chip takes off later and lands later than the one below it. */
  thenChipsTakeOffAndLandInOrder(): this {
    const windows = this.planned();
    windows.slice(1).forEach((window, index) => {
      expect(window.start).toBeGreaterThan(windows[index]?.start ?? 0);
      expect(window.end).toBeGreaterThan(windows[index]?.end ?? 0);
    });
    return this;
  }

  thenEveryChipFliesForSomeTime(): this {
    for (const { start, end } of this.planned()) {
      expect(end).toBeGreaterThan(start);
    }
    return this;
  }

  thenTheChipFliesTheWholeRange(): this {
    expect(this.planned()).toEqual([{ start: 0, end: 1 }]);
    return this;
  }

  private planned(): readonly FlightWindow[] {
    if (this.windows === undefined) {
      throw new Error(
        'SortChipFlightTestAPI: call whenEveryChipFlightIsPlanned()',
      );
    }
    return this.windows;
  }
}
