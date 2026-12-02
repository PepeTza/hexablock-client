import {
  chipTowerHeadroom,
  chipTowerLayers,
} from '@adapters/presentation/board/chip-tower';

/**
 * Testing API (Builder) for `chipTowerLayers`: a stack of chips on a cell of
 * a given size, laid out as a tower of hex tiles.
 */
export class ChipTowerTestBuilder {
  private size = 20;
  private chipCount = 0;
  private layers: readonly number[] = [];

  givenACellOfSize(size: number): this {
    this.size = size;
    return this;
  }

  givenAStackOf(chipCount: number): this {
    this.chipCount = chipCount;
    return this;
  }

  whenTheTowerIsLaidOut(): this {
    this.layers = chipTowerLayers(this.chipCount, this.size);
    return this;
  }

  /** Each layer sits `step` pixels above the one below it. */
  thenEachLayerRisesBy(step: number): void {
    expect(this.layers).toHaveLength(this.chipCount);
    this.layers.slice(1).forEach((offset, index) => {
      expect((this.layers[index] ?? 0) - offset).toBeCloseTo(step);
    });
  }

  /** The bottom chip sits on the cell centre; the others rise above it. */
  thenTheBottomChipSitsOnTheCell(): void {
    expect(this.layers[0]).toBeCloseTo(0);
  }

  thenTheTowerIsAtMost(height: number): void {
    const bottom = this.layers[0] ?? 0;
    const top = this.layers[this.layers.length - 1] ?? 0;
    expect(bottom - top).toBeLessThanOrEqual(height + 1e-9);
  }

  /** The exact offset of each layer, bottom chip first. */
  thenTheLayersAre(offsets: readonly number[]): void {
    expect(this.layers).toHaveLength(offsets.length);
    offsets.forEach((offset, index) => {
      expect(this.layers[index]).toBeCloseTo(offset);
    });
  }

  /** The room reserved above a cell covers how high this tower rises. */
  thenTheHeadroomCoversTheTower(): void {
    const rise = -(this.layers[this.layers.length - 1] ?? 0);
    const headroom = chipTowerHeadroom(this.size);
    expect(headroom).toBeGreaterThanOrEqual(rise);
    expect(headroom).toBeCloseTo(rise);
  }

  thenThereAreNoLayers(): void {
    expect(this.layers).toEqual([]);
  }
}
