import type { LevelDefinition } from '@domain/content/level-definition';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';

import { FIT_DEMO_LEVEL } from './fit-demo';

/**
 * The Hexa Fit levels bundled with the app (RN-38, #84): uses the valid
 * offline demo entry until the backend enables Fit validation and the
 * published server levels replace it in this list (D-27). Downloaded levels
 * validated by `createHexFitLevelValidator()` layer on top automatically.
 */
export const FIT_LEVELS: readonly LevelDefinition[] = [FIT_DEMO_LEVEL];

/** Starts any Fit level from its spec and unlocks the next level in order. */
export const FIT_FACTORY = new FitVariantFactory(FIT_LEVELS);
