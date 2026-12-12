import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

import { A_SORT_SPEC } from './sort-game/sort-level-mother';

/**
 * Not migrated yet (#281): `load-level.test.ts` and `composition-root.test.ts`
 * still read the Sort level from here. The Sort test data lives in
 * `sort-game/`; this file goes away when those layers are migrated.
 */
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
