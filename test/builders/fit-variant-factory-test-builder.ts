import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import {
  emptyProgress,
  type PlayerProgress,
} from '@domain/progress/player-progress';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';

/** A valid Fit v1 spec: 3-cell connected figure solved by `p2-01` + `p1-01`. */
export const A_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: -1, r: 1 },
    { q: 1, r: 0 },
  ],
  pieces: ['p2-01', 'p1-01'],
  starThresholds: { twoStars: 500, threeStars: 800 },
};

/** A second distinct Fit v1 spec: 4-cell figure solved by `p3-01` + `p1-01`. */
export const A_SECOND_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: 1, r: -1 },
    { q: -1, r: 0 },
    { q: 1, r: 0 },
  ],
  pieces: ['p3-01', 'p1-01'],
  starThresholds: { twoStars: 600, threeStars: 900 },
};

/** A third distinct Fit v1 spec: 4-cell figure solved by `p3-03` + `p1-01`. */
export const A_THIRD_FIT_SPEC = {
  figure: [
    { q: 0, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
    { q: 1, r: 0 },
  ],
  pieces: ['p3-03', 'p1-01'],
  starThresholds: { twoStars: 700, threeStars: 950 },
};

/** A published Hexa Fit level at `order`, with the id `fit-NN`. */
export function aFitLevel(
  order: number,
  spec: Readonly<Record<string, unknown>> = A_FIT_SPEC,
  id = `fit-${String(order).padStart(2, '0')}`,
): LevelDefinition {
  return LevelBuilder.fromData({
    id,
    gameId: 'hexa-fit',
    order,
    schemaVersion: 1,
    publishedAt: '2026-12-04T00:00:00Z',
    spec,
  });
}

/** Testing API for the Hexa Fit factory that starts levels from their spec. */
export class FitVariantFactoryTestBuilder {
  private levels: readonly LevelDefinition[] = [];

  givenTheBundledLevels(...levels: LevelDefinition[]): this {
    this.levels = levels;
    return this;
  }

  build(): FitVariantFactory {
    return new FitVariantFactory(this.levels);
  }

  whenTheLevelStarts(level: LevelDefinition) {
    return new FitVariantFactory(this.levels).createEngine({
      seed: null,
      level,
    });
  }

  whenALevelFinishes(
    levelId: string,
    score: number,
    progress: PlayerProgress = emptyProgress('hexa-fit'),
    factory: FitVariantFactory = new FitVariantFactory(this.levels),
  ) {
    return factory.createProgressModel().evaluate(progress, {
      gameId: 'hexa-fit',
      levelId,
      reason: 'victory',
      score,
      moveCount: 2,
      durationMs: 12_000,
      seed: null,
    });
  }
}

export const cell = (q: number, r: number): HexCoord => new HexCoord(q, r);
