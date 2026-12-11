import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

import { A_FIT_SPEC } from './fit-game/fit-level-mother';

/**
 * Not migrated yet (#281): `test/frameworks/composition-root.test.ts` still
 * reads these specs from here. The Fit test data lives in `fit-game/`; this
 * file goes away when the frameworks tests are migrated.
 */
export {
  A_FIT_SPEC,
  A_SECOND_FIT_SPEC,
  A_THIRD_FIT_SPEC,
} from './fit-game/fit-level-mother';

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
