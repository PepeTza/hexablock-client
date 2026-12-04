import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';

import level01 from '../../levels/hexa-fit/level-01.json';
import level02 from '../../levels/hexa-fit/level-02.json';
import level03 from '../../levels/hexa-fit/level-03.json';
import level04 from '../../levels/hexa-fit/level-04.json';
import level05 from '../../levels/hexa-fit/level-05.json';
import level06 from '../../levels/hexa-fit/level-06.json';
import level07 from '../../levels/hexa-fit/level-07.json';
import level08 from '../../levels/hexa-fit/level-08.json';
import level09 from '../../levels/hexa-fit/level-09.json';
import level10 from '../../levels/hexa-fit/level-10.json';
import level11 from '../../levels/hexa-fit/level-11.json';
import level12 from '../../levels/hexa-fit/level-12.json';
import level13 from '../../levels/hexa-fit/level-13.json';
import level14 from '../../levels/hexa-fit/level-14.json';
import level15 from '../../levels/hexa-fit/level-15.json';

/**
 * The 15 Hexa Fit levels bundled with the app (RN-38, #84): copies of the
 * levels published on the server, so progress and scores use the server's
 * ids (`design-level` skill §4, D-27). Downloaded levels layer after them.
 */
export const FIT_LEVELS: readonly LevelDefinition[] = [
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
  level11,
  level12,
  level13,
  level14,
  level15,
].map((data) => LevelBuilder.fromData(data));

/** Starts any Fit level from its spec and unlocks the next level in order. */
export const FIT_FACTORY = new FitVariantFactory(FIT_LEVELS);
