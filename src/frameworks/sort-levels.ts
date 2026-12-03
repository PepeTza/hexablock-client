import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { SortVariantFactory } from '@domain/variants/hexa-sort/sort-variant-factory';

import level01 from '../../levels/hexa-sort/level-01.json';
import level02 from '../../levels/hexa-sort/level-02.json';
import level03 from '../../levels/hexa-sort/level-03.json';
import level04 from '../../levels/hexa-sort/level-04.json';
import level05 from '../../levels/hexa-sort/level-05.json';
import level06 from '../../levels/hexa-sort/level-06.json';
import level07 from '../../levels/hexa-sort/level-07.json';
import level08 from '../../levels/hexa-sort/level-08.json';
import level09 from '../../levels/hexa-sort/level-09.json';
import level10 from '../../levels/hexa-sort/level-10.json';

/**
 * The 10 Hexa Sort levels bundled with the app (RN-38, #89): copies of the
 * levels published on the server, so progress and scores use the server's
 * ids (`design-level` skill §4). Downloaded levels are added after them.
 */
export const SORT_LEVELS: readonly LevelDefinition[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
].map((data) => LevelBuilder.fromData(data));

/** Starts any Sort level from its spec; the next level follows the bundled order. */
export const SORT_FACTORY = new SortVariantFactory(SORT_LEVELS);
