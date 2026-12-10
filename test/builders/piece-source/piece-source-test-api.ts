import type { IPieceSource } from '@domain/engine/pieces/piece-source';

import {
  DEFAULT_SEED,
  PieceSourceMother,
  type WeightedEntrySpec,
} from './piece-source-mother';

type SourceKind = 'fixed' | 'uniform-random' | 'weighted-random';
type SourceItem = string | number;
type ErrorType = abstract new (...args: never[]) => Error;

/**
 * Testing API: `FixedPieceSource` and `RandomPieceSource` behaviour (with
 * `SeededRandom` determinism, seeds and weights). `given` records the pool,
 * weights, seed or initial draws in primitives; `when` builds the source(s)
 * via `PieceSourceMother` and draws or clones; `then` checks drawn sequences,
 * remaining availability or `RangeError` rejections.
 */
export class PieceSourceTestAPI {
  private kind: SourceKind = 'fixed';
  private items: SourceItem[] = [];
  private weightedEntries: readonly WeightedEntrySpec<SourceItem>[] = [];
  private seed: number = DEFAULT_SEED;
  private secondSeed: number = DEFAULT_SEED;
  private preDrawCount = 0;
  private mutateInputAfterCreation = false;

  private source: IPieceSource<SourceItem> | null = null;
  private drawn: readonly SourceItem[] = [];
  private secondDrawn: readonly SourceItem[] = [];
  private stepResults: readonly (SourceItem | null)[] = [];
  private hasMoreBefore: boolean | null = null;
  private hasMoreAfter: boolean | null = null;
  private failure: unknown = null;

  // GIVEN
  givenAFixedList(items: SourceItem[]): this {
    this.kind = 'fixed';
    this.items = items;
    return this;
  }

  givenARandomPool(pool: readonly SourceItem[], seed?: number): this {
    this.kind = 'uniform-random';
    this.items = [...pool];
    if (seed !== undefined) {
      this.seed = seed;
    }
    return this;
  }

  givenAWeightedPool(
    entries: readonly WeightedEntrySpec<SourceItem>[],
    seed?: number,
  ): this {
    this.kind = 'weighted-random';
    this.weightedEntries = entries;
    if (seed !== undefined) {
      this.seed = seed;
    }
    return this;
  }

  givenTwoSeeds(first: number, second: number): this {
    this.seed = first;
    this.secondSeed = second;
    return this;
  }

  givenItemsWereAlreadyDrawn(count: number): this {
    this.preDrawCount = count;
    return this;
  }

  givenTheInputListIsMutatedAfterCreation(): this {
    this.mutateInputAfterCreation = true;
    return this;
  }

  // WHEN
  whenCreatingTheSource(): this {
    this.attempt(() => {
      this.source = this.buildSource(this.seed);
    });
    return this;
  }

  whenDrawing(count: number): this {
    const source = this.readySource();
    this.attempt(() => {
      this.drawn = source.draw(count);
      this.hasMoreAfter = source.hasNext();
    });
    return this;
  }

  whenDrawingThenDrawingAgain(firstCount: number, secondCount: number): this {
    const source = this.readySource();
    this.drawn = source.draw(firstCount);
    this.secondDrawn = source.draw(secondCount);
    this.hasMoreAfter = source.hasNext();
    return this;
  }

  whenDrawingOneByOne(steps: number): this {
    const source = this.readySource();
    this.hasMoreBefore = source.hasNext();
    const results: (SourceItem | null)[] = [];
    for (let i = 0; i < steps; i++) {
      results.push(source.next());
    }
    this.stepResults = results;
    this.hasMoreAfter = source.hasNext();
    return this;
  }

  whenTwoSourcesDraw(count: number): this {
    const first = this.buildSource(this.seed);
    const second = this.buildSource(this.secondSeed);
    this.drawn = first.draw(count);
    this.secondDrawn = second.draw(count);
    return this;
  }

  whenCloningAndDrawingFromBoth(count: number): this {
    const original = this.readySource();
    const copy = original.clone();
    this.secondDrawn = copy.draw(count);
    this.drawn = original.draw(count);
    return this;
  }

  // THEN
  thenDrawnIs(expected: readonly SourceItem[]): this {
    expect(this.drawn).toEqual(expected);
    return this;
  }

  thenSecondDrawIs(expected: readonly SourceItem[]): this {
    expect(this.secondDrawn).toEqual(expected);
    return this;
  }

  thenStepsAre(expected: readonly (SourceItem | null)[]): this {
    expect(this.stepResults).toEqual(expected);
    return this;
  }

  thenHasMoreBefore(expected: boolean): this {
    expect(this.hasMoreBefore).toBe(expected);
    return this;
  }

  thenHasMoreAfter(expected: boolean): this {
    expect(this.hasMoreAfter).toBe(expected);
    return this;
  }

  thenBothSequencesMatch(): this {
    expect(this.secondDrawn).toEqual(this.drawn);
    return this;
  }

  thenSequencesDiffer(): this {
    expect(this.drawn).not.toEqual(this.secondDrawn);
    return this;
  }

  thenDrawnHasVariety(): this {
    expect(new Set(this.drawn).size).toBeGreaterThan(1);
    return this;
  }

  thenCountOfItemIsBetween(
    item: SourceItem,
    minExclusive: number,
    maxExclusive: number,
  ): this {
    const count = this.drawn.filter((entry) => entry === item).length;
    expect(count).toBeGreaterThan(minExclusive);
    expect(count).toBeLessThan(maxExclusive);
    return this;
  }

  thenItIsRefusedWith(errorType: ErrorType): this {
    expect(this.failure).toBeInstanceOf(errorType);
    return this;
  }

  // Helpers
  private buildSource(seed: number): IPieceSource<SourceItem> {
    if (this.kind === 'fixed') {
      const source = PieceSourceMother.aFixedSource(this.items);
      if (this.mutateInputAfterCreation) {
        this.items.push('extra');
        this.items[0] = 'mutated';
      }
      return source;
    }
    if (this.kind === 'uniform-random') {
      return PieceSourceMother.aUniformRandomSource(this.items, seed);
    }
    return PieceSourceMother.aWeightedRandomSource(this.weightedEntries, seed);
  }

  private readySource(): IPieceSource<SourceItem> {
    if (this.source !== null) return this.source;
    const source = this.buildSource(this.seed);
    if (this.preDrawCount > 0) {
      source.draw(this.preDrawCount);
    }
    this.source = source;
    return source;
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error) {
      this.failure = error;
    }
  }
}
