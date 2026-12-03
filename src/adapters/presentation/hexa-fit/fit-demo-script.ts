import { HexCoord } from '@domain/engine/hex/hex-coord';
import type { FitMove } from '@domain/variants/hexa-fit/fit-rules';

import type { DemoScript } from '../demo/demo-replay';

/**
 * The Hexa Fit demo of the main menu (#118): the demo level solved, the
 * two-cell piece turned once. Fit uses no seed (D-15); the replay ignores it.
 * Written for the temporary `FIT_DEMO_FACTORY` level: record it again when
 * the Fit levels are bundled (#84; the composition-root test fails until
 * then).
 */
export const FIT_DEMO_SCRIPT: DemoScript<FitMove<HexCoord>> = {
  seed: 0,
  moves: [
    { pieceId: 0, anchor: HexCoord.ORIGIN, rotationSteps: 1 },
    { pieceId: 1, anchor: new HexCoord(1, 0) },
  ],
};
