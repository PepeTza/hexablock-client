import { isIntIn, isRecord } from '@domain/engine/guards/type-guards';

interface Bounds {
  readonly min: number;
  readonly max: number;
}

/**
 * Testing API: the shared type guards (`isRecord`, `isIntIn`). `given`
 * records the values and bounds; `when` runs the guard over every value;
 * `then` checks that each one was accepted or rejected.
 */
export class TypeGuardsTestAPI {
  private values: readonly unknown[] = [];
  private bounds: Bounds = { min: 0, max: 0 };
  private results: readonly boolean[] = [];

  givenValues(values: readonly unknown[]): this {
    this.values = values;
    return this;
  }

  givenBounds(min: number, max: number): this {
    this.bounds = { min, max };
    return this;
  }

  whenCheckingEachValueIsARecord(): this {
    this.results = this.values.map((value) => isRecord(value));
    return this;
  }

  whenCheckingEachValueIsAnIntegerInBounds(): this {
    const { min, max } = this.bounds;
    this.results = this.values.map((value) => isIntIn(value, min, max));
    return this;
  }

  thenEveryValueIsAccepted(): void {
    expect(this.results).toEqual(this.values.map(() => true));
  }

  thenEveryValueIsRejected(): void {
    expect(this.results).toEqual(this.values.map(() => false));
  }
}
