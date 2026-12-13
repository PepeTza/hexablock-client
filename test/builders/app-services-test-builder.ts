import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { SortGamePresenter } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ILevelValidator } from '@domain/content/level-validator';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { GameId } from '@domain/progress/player-progress';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';
import { FIT_FACTORY } from '@frameworks/fit-levels';
import {
  type AppServiceDependencies,
  type AppServices,
  appVariants,
  createAppServices,
  startFitWith,
  startLinesWith,
  startMergeWith,
  startSortWith,
  type VariantRegistration,
  type VariantWiring,
} from '@frameworks/composition-root';
import { fitGameScreen } from '@frameworks/ui/screens/FitGameScreen';

/** The app built from `deps`, with the variants it registered and the wiring they got. */
export interface WiredApp {
  readonly services: AppServices;
  readonly registrations: readonly VariantRegistration[];
  readonly wiring: VariantWiring;
}

/**
 * Object Mother for the composition root: builds the app with its own
 * variants (`appVariants`) and keeps what the composition root handed them,
 * so a test can play a game that finishes through the app's real end of game
 * (CU-07) without a screen.
 */
export function aWiredApp(deps: AppServiceDependencies): WiredApp {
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

/** A Hexa Lines game with `seed`, started as the app starts it (`startLinesWith`). */
export function aLinesGameIn(
  app: WiredApp,
  seed: number,
): LinesGamePresenter<HexCoord> {
  return startLinesWith(
    app.wiring.finishGame,
    app.wiring.audioPlayer,
    app.wiring.onListenerError,
  )(seed);
}

/**
 * A Hexa Merge game with `seed`, started as the app starts it
 * (`startMergeWith`), on `boardRadius` or the default board.
 */
export function aMergeGameIn(
  app: WiredApp,
  seed: number,
  boardRadius?: number,
): MergeGamePresenter<HexCoord> {
  return startMergeWith(app.wiring.finishGame, app.wiring.onListenerError)(
    seed,
    boardRadius,
  );
}

/** Builds `aWiredApp` with custom bundled Hexa Fit levels using an isolated factory. */
export function aWiredAppWithFitLevels(
  deps: AppServiceDependencies,
  fitLevels: readonly LevelDefinition[],
): { readonly app: WiredApp; readonly fitFactory: FitVariantFactory } {
  const fitFactory = new FitVariantFactory(fitLevels);
  const app = aWiredApp({
    ...deps,
    variants: (wiring) =>
      appVariants(wiring).map((registration) =>
        registration.factory.gameId === 'hexa-fit'
          ? {
              ...registration,
              factory: fitFactory,
              bundledLevels: fitLevels,
              screen: fitGameScreen({
                start: startFitWith(
                  wiring.finishGame,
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
  return { app, fitFactory };
}

/** A Hexa Fit level, started as the app starts it (`startFitWith`). */
export function aFitGameIn(
  app: WiredApp,
  level: LevelDefinition,
  factory: FitVariantFactory = FIT_FACTORY,
): FitGamePresenter<HexCoord> {
  return startFitWith(
    app.wiring.finishGame,
    app.wiring.audioPlayer,
    factory,
    app.wiring.texts,
    app.wiring.onListenerError,
  )(level);
}

/** A Hexa Sort level with `seed`, started as the app starts it (`startSortWith`). */
export function aSortGameIn(
  app: WiredApp,
  level: LevelDefinition,
  seed: number | undefined,
): SortGamePresenter<HexCoord> {
  return startSortWith(
    app.wiring.finishGame,
    app.wiring.audioPlayer,
    app.wiring.texts,
    app.wiring.onListenerError,
  )(level, seed);
}

/** What a test variant brings to the app besides its id. */
export interface TestVariantOptions {
  readonly bundledLevels?: readonly LevelDefinition[];
  readonly levelValidator?: ILevelValidator;
}

/**
 * A level-based fifth variant registered only for the test, with no game
 * behind it: its engine and progress model are never used by the tests that
 * register it (levels and content refresh), so asking for them fails loudly.
 */
export function aLevelBasedVariant(
  gameId: GameId,
  options: TestVariantOptions = {},
): VariantRegistration {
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
