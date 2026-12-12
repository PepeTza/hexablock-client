import {
  chipTowerHeadroom,
  chipTowerLayers,
} from '@adapters/presentation/board/chip-tower';

/**
 * Testing API: a stack of chips laid out as a tower of hex tiles on a cell
 * (`chipTowerLayers`, Hexa Sort). `given` records the cell size and the
 * number of chips; `when` lays the tower out; `then` checks the offset of
 * each layer, bottom chip first (down is positive).
 */
export class ChipTowerTestAPI {
  private size = 20;
  private chipCount = 0;
  private layers: readonly number[] | undefined;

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
  thenEachLayerRisesBy(step: number): this {
    const layers = this.laidOut();
    expect(layers).toHaveLength(this.chipCount);
    layers.slice(1).forEach((offset, index) => {
      expect((layers[index] ?? 0) - offset).toBeCloseTo(step);
    });
    return this;
  }

  /** The bottom chip sits on the cell centre; the others rise above it. */
  thenTheBottomChipSitsOnTheCell(): this {
    expect(this.laidOut()[0]).toBeCloseTo(0);
    return this;
  }

  thenTheTowerIsAtMost(height: number): this {
    const layers = this.laidOut();
    const bottom = layers[0] ?? 0;
    const top = layers[layers.length - 1] ?? 0;
    expect(bottom - top).toBeLessThanOrEqual(height + 1e-9);
    return this;
  }

  /** The exact offset of each layer, bottom chip first. */
  thenTheLayersAre(...offsets: number[]): this {
    const layers = this.laidOut();
    expect(layers).toHaveLength(offsets.length);
    offsets.forEach((offset, index) => {
      expect(layers[index]).toBeCloseTo(offset);
    });
    return this;
  }

  /** The room reserved above a cell covers how high this tower rises. */
  thenTheHeadroomCoversTheTower(): this {
    const layers = this.laidOut();
    const rise = -(layers[layers.length - 1] ?? 0);
    expect(chipTowerHeadroom(this.size)).toBeCloseTo(rise);
    return this;
  }

  thenThereAreNoLayers(): this {
    expect(this.laidOut()).toEqual([]);
    return this;
  }

  private laidOut(): readonly number[] {
    if (this.layers === undefined) {
      throw new Error('ChipTowerTestAPI: call whenTheTowerIsLaidOut()');
    }
    return this.layers;
  }
}
