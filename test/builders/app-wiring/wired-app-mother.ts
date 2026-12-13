import type { LevelDefinition } from '@domain/content/level-definition';
import type { ILevelValidator } from '@domain/content/level-validator';
import type { GameId } from '@domain/progress/player-progress';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';
import {
  type AppServiceDependencies,
  type AppServices,
  appVariants,
  createAppServices,
  startFitWith,
  type VariantRegistration,
  type VariantWiring,
} from '@frameworks/composition-root';
import { fitGameScreen } from '@frameworks/ui/screens/FitGameScreen';

/** The id of the fifth variant that tests register next to the app's four. */
export const THE_TEST_VARIANT = 'hexa-quest';

/** The app built from its dependencies, with the variants it registered and the wiring they got. */
export interface WiredApp {
  readonly services: AppServices;
  readonly registrations: readonly VariantRegistration[];
  readonly wiring: VariantWiring;
}

/** What a test variant brings to the app besides its id. */
export interface TestVariantOptions {
  readonly bundledLevels?: readonly LevelDefinition[];
  readonly levelValidator?: ILevelValidator;
}

/**
 * Object Mother for the composition root: builds the app with its own
 * variants (`appVariants`) and keeps what the composition root handed them,
 * so a test can play a game that finishes through the app's real end of game
 * (CU-07) without a screen. `build` is the only assembler of an app and
 * refuses one that registered no variants; `buildVariant` is the only one of
 * a test variant and refuses one without an id.
 */
export class WiredAppMother {
  /** The app with its own four variants. */
  static anApp(deps: AppServiceDependencies): WiredApp {
    return WiredAppMother.build(deps);
  }

  /**
   * The app whose Hexa Fit has only `fitLevels` bundled, on a factory of its own.
   * It mirrors how `appVariants` registers Hexa Fit (src/frameworks/composition-root.ts)
   * and must follow it if that wiring changes.
   */
  static anAppWithFitLevels(
    deps: AppServiceDependencies,
    fitLevels: readonly LevelDefinition[],
  ): WiredApp {
    const fitFactory = new FitVariantFactory(fitLevels);
    return WiredAppMother.build({
      ...deps,
      variants: (wiring) =>
        appVariants(wiring).map((registration) =>
          registration.factory.gameId === fitFactory.gameId
            ? {
                ...registration,
                factory: fitFactory,
                bundledLevels: fitLevels,
                screen: fitGameScreen({
                  start: startFitWith(
                    wiring.finishGame,
                    wiring.commands,
                    wiring.audioPlayer,
                    fitFactory,
                    wiring.texts,
                    wiring.onListenerError,
                  ),
                  loadLevel: (levelId) =>
                    wiring.loadLevel(fitFactory.gameId, levelId),
                  createProjection: wiring.createBoardProjection,
                }),
              }
            : registration,
        ),
    });
  }

  /**
   * A level-based variant registered only for the test, with no game behind
   * it: its engine and progress model are never used by the tests that
   * register it (levels and content refresh), so asking for them fails loudly.
   */
  static aLevelBasedVariant(
    gameId: GameId = THE_TEST_VARIANT,
    options: TestVariantOptions = {},
  ): VariantRegistration {
    return WiredAppMother.buildVariant(gameId, options);
  }

  private static build(deps: AppServiceDependencies): WiredApp {
    let wired: Omit<WiredApp, 'services'> | undefined;
    const services = createAppServices({
      ...deps,
      variants: (wiring) => {
        const registrations = (deps.variants ?? appVariants)(wiring);
        wired = { registrations, wiring };
        return registrations;
      },
    });
    if (wired === undefined) throw new Error('The app registered no variants');
    return { services, ...wired };
  }

  private static buildVariant(
    gameId: GameId,
    options: TestVariantOptions,
  ): VariantRegistration {
    if (gameId.trim() === '') {
      throw new Error('WiredAppMother: refused a variant without an id');
    }
    const unused = (): never => {
      throw new Error(`The test variant ${gameId} is never played`);
    };
    return {
      factory: {
        gameId,
        usesSeed: false,
        usesLevels: true,
        createEngine: unused,
        createProgressModel: unused,
      },
      screen: () => null,
      ...options,
    };
  }
}
