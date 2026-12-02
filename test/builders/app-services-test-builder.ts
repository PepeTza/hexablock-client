import { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { createLinesGame } from '@domain/variants/hexa-lines/lines-game';
import {
  type AppServiceDependencies,
  type AppServices,
  appVariants,
  createAppServices,
  type VariantRegistration,
  type VariantWiring,
} from '@frameworks/composition-root';

/** Object Mother for the composition root: the app wired with test doubles. */

/** The app built from `deps`, with the variants it registered and the wiring they got. */
export interface WiredApp {
  readonly services: AppServices;
  readonly registrations: readonly VariantRegistration[];
  readonly wiring: VariantWiring;
}

/**
 * Builds the app with its own variants (`appVariants`) and keeps what the
 * composition root handed them, so a test can play a game that finishes
 * through the app's real end of game (CU-07) without a screen.
 */
export function aWiredApp(deps: AppServiceDependencies): WiredApp {
  let wired: Omit<WiredApp, 'services'> | undefined;
  const services = createAppServices({
    ...deps,
    variants: (wiring) => {
      const registrations = appVariants(wiring);
      wired = { registrations, wiring };
      return registrations;
    },
  });
  if (wired === undefined) throw new Error('The app registered no variants');
  return { services, ...wired };
}

/** A Hexa Lines game with `seed` whose end runs through the app's `FinishGame`. */
export function aLinesGameIn(
  app: WiredApp,
  seed: number,
): LinesGamePresenter<HexCoord> {
  const session = createLinesGame(seed);
  session.subscribe((event) => {
    if (event.type === 'MoveApplied') app.wiring.audioPlayer.playEffect('move');
  });
  return new LinesGamePresenter(session, app.wiring.finishGame, Date.now);
}
