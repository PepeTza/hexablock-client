import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { emptyProgress } from '@domain/progress/player-progress';
import { SortVariantFactory } from '@domain/variants/hexa-sort/sort-variant-factory';

import { A_SORT_SPEC } from './sort-game/sort-level-mother';

/** Moved to `sort-game/`; re-exported for the tests not migrated yet (#281). */
export { A_SORT_SPEC };

/** A published Hexa Sort level at `order`, with the id `sort-NN`. */
export function aSortLevel(
  order: number,
  spec: Readonly<Record<string, unknown>> = A_SORT_SPEC,
): LevelDefinition {
  return LevelBuilder.fromData({
    id: `sort-${String(order).padStart(2, '0')}`,
    gameId: 'hexa-sort',
    order,
    schemaVersion: 1,
    publishedAt: '2026-12-03T07:00:00Z',
    spec,
  });
}

/** Testing API for the Hexa Sort factory that starts levels from their spec. */
export class SortVariantFactoryTestBuilder {
  private levels: readonly LevelDefinition[] = [];

  givenTheBundledLevels(...levels: LevelDefinition[]): this {
    this.levels = levels;
    return this;
  }

  whenTheLevelStarts(level: LevelDefinition, seed = 7) {
    return new SortVariantFactory(this.levels).createEngine({ seed, level });
  }

  /** The level the progress model unlocks after a first win of `levelId`. */
  whenTheLevelIsWonTheFirstTime(levelId: string): string | null {
    return new SortVariantFactory(this.levels)
      .createProgressModel()
      .evaluate(emptyProgress('hexa-sort'), {
        gameId: 'hexa-sort',
        levelId,
        reason: 'victory',
        score: 50,
        moveCount: 9,
        durationMs: 60_000,
        seed: 7,
      }).unlockedLevelId;
  }
}

export const cell = (q: number, r: number): HexCoord => new HexCoord(q, r);
