import { DemoReplay } from '@adapters/presentation/demo/demo-replay';
import {
  type DemoFactory,
  MenuDemoRegistry,
} from '@adapters/presentation/demo/menu-demo-registry';
import { LINES_DEMO_SCRIPT } from '@adapters/presentation/hexa-lines/lines-demo-script';
import { MERGE_DEMO_SCRIPT } from '@adapters/presentation/hexa-merge/merge-demo-script';
import { FIT_DEMO_SCRIPT } from '@adapters/presentation/hexa-fit/fit-demo-script';
import { SORT_DEMO_SCRIPT } from '@adapters/presentation/hexa-sort/sort-demo-script';
import { HttpAuthService } from '@adapters/http/http-auth-service';
import { HttpClient } from '@adapters/http/http-client';
import { HttpLeaderboardApi } from '@adapters/http/http-leaderboard-api';
import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import { HttpProgressApi } from '@adapters/http/http-progress-api';
import { HttpScoreApi } from '@adapters/http/http-score-api';
import { HttpBoardConfigReader } from '@adapters/http/http-board-config-reader';
import { HttpSeedConfigReader } from '@adapters/http/http-seed-config-reader';
import { InMemoryEventBus } from '@adapters/events/in-memory-event-bus';
import { CombinedLevelRepository } from '@adapters/persistence/combined-level-repository';
import type { ISqlDatabase } from '@adapters/persistence/sql-database';
import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import { SqliteLevelStore } from '@adapters/persistence/sqlite-level-store';
import { SqliteSeedConfigStore } from '@adapters/persistence/sqlite-seed-config-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import {
  SqliteAudioSettingsStore,
  SqliteHapticsSettingStore,
  SqliteSettingsStore,
} from '@adapters/persistence/sqlite-settings-store';
import {
  LanguageTexts,
  type ITextSource,
} from '@adapters/presentation/i18n/text-source';
import { SettingsPresenter } from '@adapters/presentation/settings/settings-presenter';
import { ProgressSyncQueue } from '@adapters/queue/progress-sync-queue';
import { ScoreSubmissionQueue } from '@adapters/queue/score-submission-queue';
import { AccountPresenter } from '@adapters/presentation/account/account-presenter';
import { LeaderboardPresenter } from '@adapters/presentation/leaderboard/leaderboard-presenter';
import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import type { IAudioSettingsStore } from '@application/ports/audio-settings-store';
import type { IHapticsSettingStore } from '@application/ports/haptics-setting-store';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import type { ILevelCatalogApi } from '@application/ports/level-catalog-api';
import type { IPendingProgressSyncStore } from '@application/ports/pending-progress-sync-store';
import type { ISeedConfigApi } from '@application/ports/seed-config-api';
import type { IBoardConfigApi } from '@application/ports/board-config-api';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import {
  FitGamePresenter,
  type FitGameCommands,
} from '@adapters/presentation/hexa-fit/fit-game-presenter';
import {
  LinesGamePresenter,
  type LinesGameCommands,
} from '@adapters/presentation/hexa-lines/lines-game-presenter';
import {
  MergeGamePresenter,
  type MergeGameCommands,
} from '@adapters/presentation/hexa-merge/merge-game-presenter';
import {
  SortGamePresenter,
  type SortGameCommands,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { AsyncAuthorizationCommandServiceDecorator } from '@application/aspects/authorization-decorator';
import { AsyncCachingCommandServiceDecorator } from '@application/aspects/caching-decorator';
import {
  AsyncExceptionHandlingCommandServiceDecorator,
  ExceptionHandlingCommandServiceDecorator,
} from '@application/aspects/exception-handling-decorator';
import { AsyncCoalescingCommandServiceDecorator } from '@application/aspects/coalescing-decorator';
import {
  AsyncLoggingCommandServiceDecorator,
  LoggingCommandServiceDecorator,
} from '@application/aspects/logging-use-case-decorator';
import { AsyncRetryCommandServiceDecorator } from '@application/aspects/retry-decorator';
import { ProgressUpdateQueue } from '@application/common/progress-update-queue';
import {
  type ApplyMoveInput,
  type ApplyMoveOutput,
  ApplyMoveUseCase,
} from '@application/use-cases/apply-move';
import {
  type RedoMoveInput,
  type RedoMoveOutput,
  RedoMoveUseCase,
} from '@application/use-cases/redo-move';
import {
  type PauseGameInput,
  type PauseGameOutput,
  PauseGameUseCase,
} from '@application/use-cases/pause-game';
import {
  type UndoMoveInput,
  type UndoMoveOutput,
  UndoMoveUseCase,
} from '@application/use-cases/undo-move';
import { ChangeLanguageUseCase } from '@application/use-cases/change-language';
import {
  type FinishGameCommand,
  type FinishGameDeps,
  type FinishGameOutput,
  FinishGameUseCase,
} from '@application/use-cases/finish-game';
import { LoadAudioSettingsUseCase } from '@application/use-cases/load-audio-settings';
import { UpdateAudioSettingsUseCase } from '@application/use-cases/update-audio-settings';
import type { GameState } from '@domain/engine/game/game-state';
import type { ILevelValidator } from '@domain/content/level-validator';
import type {
  DomainEvent,
  ListenerErrorHandler,
} from '@domain/engine/events/domain-event';
import {
  type IGameSession,
  type IVariantFactory,
  type RegisteredVariantFactory,
  VariantFactoryRegistry,
} from '@domain/engine/game/variant-factory';
import type { GameId } from '@domain/progress/player-progress';
import { LoadLanguageUseCase } from '@application/use-cases/load-language';
import type { IAudioPlayer } from '@application/ports/audio-player';
import { LoadFixedSeedUseCase } from '@application/use-cases/load-fixed-seed';
import { LoadBoardRadiusUseCase } from '@application/use-cases/load-board-radius';
import {
  StartGameUseCase,
  type StartGameInput,
  type StartGameOutput,
} from '@application/use-cases/start-game';
import { ClockSeedGenerator } from '@adapters/seed/clock-seed-generator';
import { Either } from '@application/common/either';
import type { IAppActivity } from '@application/ports/app-activity';
import {
  type IPausableGame,
  PauseOnBackgroundUseCase,
  type StopWatching,
} from '@application/use-cases/pause-on-background';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { IDeviceLanguage } from '@application/ports/device-language';
import {
  type AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_PLACEMENT_HAPTICS_ENABLED,
  isVolume,
} from '@domain/settings/audio-settings';
import { isSupportedLanguage } from '@domain/settings/language';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { createLinesGame } from '@domain/variants/hexa-lines/lines-game';
import {
  LinesVariantFactory,
  type LinesSession,
} from '@domain/variants/hexa-lines/lines-variant-factory';
import {
  FitVariantFactory,
  type FitSession,
} from '@domain/variants/hexa-fit/fit-variant-factory';
import { createHexFitLevelValidator } from '@domain/variants/hexa-fit/hex-fit-level-validator';
import { createHexSortGame } from '@domain/variants/hexa-sort/hex-sort-game';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import { startMergeGame } from '@domain/variants/hexa-merge/merge-game';
import {
  MergeVariantFactory,
  type MergeSession,
  type MergeStartOptions,
} from '@domain/variants/hexa-merge/merge-variant-factory';
import { GameResultPresenter } from '@adapters/presentation/game-result/game-result-presenter';
import { MainMenuPresenter } from '@adapters/presentation/main-menu/main-menu-presenter';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import type {
  IAccountRegistration,
  IAuthService,
  ISessionRenewal,
} from '@application/ports/auth-service';
import type { IAccountLocalData } from '@application/ports/account-local-data';
import type { IAuthSessionStore } from '@application/ports/auth-session-store';
import type { IEventBus } from '@application/ports/event-bus';
import type { IDelay } from '@application/ports/delay';
import type { IIdGenerator } from '@application/ports/id-generator';
import type { ILeaderboardApi } from '@application/ports/leaderboard-api';
import type { IPendingScoreStore } from '@application/ports/pending-score-store';
import type { ILevelRepository } from '@application/ports/level-repository';
import type { IClock, ILogger } from '@application/ports/logger';
import type { IProgressApi } from '@application/ports/progress-api';
import type { IProgressRepository } from '@application/ports/progress-repository';
import type { IScoreApi } from '@application/ports/score-api';
import type { ISessionProvider } from '@application/ports/session-provider';
import { GetLeaderboardUseCase } from '@application/use-cases/get-leaderboard';
import {
  LoadLevelsUseCase,
  type LevelSelection,
  type LoadLevelsInput,
} from '@application/use-cases/load-levels';
import { LoadProgressSummaryUseCase } from '@application/use-cases/load-progress-summary';
import { LoginUseCase } from '@application/use-cases/login';
import {
  type LogoutCommand,
  type LogoutResult,
  LogoutUseCase,
} from '@application/use-cases/logout';
import { PullProgressUseCase } from '@application/use-cases/pull-progress';
import {
  LoadPlacementHapticsUseCase,
  type UpdatePlacementHapticsCommand,
  UpdatePlacementHapticsUseCase,
} from '@application/use-cases/placement-haptics';
import {
  RefreshContentUseCase,
  type RefreshContentReport,
} from '@application/use-cases/refresh-content';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import { RenewSessionUseCase } from '@application/use-cases/renew-session';
import {
  SubmitPendingScoresUseCase,
  type SubmitPendingScoresReport,
} from '@application/use-cases/submit-pending-scores';
import {
  SyncProgressUseCase,
  type SyncProgressReport,
} from '@application/use-cases/sync-progress';
import type {
  AsyncCommandService,
  CommandService,
} from '@application/use-cases/use-case';

import { createFitDemo } from './fit-demo';
import { FIT_LEVELS } from './fit-levels';
import { SORT_DEMO_SPEC } from './sort-demo';
import { SORT_FACTORY, SORT_LEVELS } from './sort-levels';
import type { SortSession } from '@domain/variants/hexa-sort/sort-variant-factory';
import { ExpoAudioPlayer } from './audio/expo-audio-player';
import { ExpoCryptoIdGenerator } from './ids/expo-crypto-id-generator';
import { ReactNativeAppActivity } from './lifecycle/react-native-app-activity';
import { ExpoDeviceLanguage } from './localization/expo-device-language';
import { createSessionStorage } from './storage/session-storage';
import { ExpoSqliteDatabase } from './storage/expo-sqlite-database';
import { platformKeyValueStorage } from './storage/platform-key-value-storage';
import { SecureStoreAuthSessionStore } from './storage/secure-store-auth-session-store';
import { TimeoutDelay } from './timers/timeout-delay';
import { syncPlacementHaptics } from './ui/components/placement-haptics';
import {
  type GameScreen,
  GameScreenRegistry,
} from './ui/navigation/game-screen-registry';
import { fitCellRenderer, fitGameScreen } from './ui/screens/FitGameScreen';
import {
  linesCellRenderer,
  linesGameScreen,
} from './ui/screens/LinesGameScreen';
import {
  mergeCellRenderer,
  mergeGameScreen,
} from './ui/screens/MergeGameScreen';
import { sortCellRenderer, sortGameScreen } from './ui/screens/SortGameScreen';

/** Services exposed to UI screens through `ServicesProvider`. */
export interface AppServices {
  readonly mainMenu: MainMenuPresenter;
  readonly gameResult: GameResultPresenter;
  readonly loadHighScore: (gameId: GameId) => Promise<number | undefined>;
  readonly audioPlayer: Pick<IAudioPlayer, 'playEffect'>;
  readonly account: AccountPresenter;
  readonly leaderboard: LeaderboardPresenter;
  readonly settings: SettingsPresenter;
  /** The current language and its texts; the UI subscribes to redraw (HU06). */
  readonly texts: Pick<LanguageTexts, 'language' | 'messages' | 'subscribe'>;
  /**
   * Called once before the first screen: the stored language, or the
   * phone's on the first launch (RN-41). Never fails: the fallback stays.
   */
  readonly loadLanguage: () => Promise<void>;
  /**
   * Called once before the first screen: loads saved audio toggles (or defaults
   * to both enabled) and applies them to `IAudioPlayer` (HU05, CU-09 A1).
   */
  readonly loadAudioSettings: () => Promise<void>;
  /**
   * Called once before the first screen: loads placement vibration preference
   * (with one-time legacy migration) and syncs it (CU-09).
   */
  readonly loadPlacementHaptics: () => Promise<void>;
  readonly sessionOnlyProgress?: () => boolean;
  readonly loadLevels?: AsyncCommandService<LoadLevelsInput, LevelSelection>;
  /** The game screen of each registered variant, by `gameId` (#241). */
  readonly gameScreens: Pick<GameScreenRegistry, 'screenFor'>;
  /** The demo of each variant's menu card, by `gameId` (#118). */
  readonly menuDemos: Pick<MenuDemoRegistry, 'demoFor'>;
  /**
   * While a game is on screen, going to the background pauses it (CU-06,
   * RN-07); returns how to stop watching when the game leaves the screen.
   */
  readonly watchBackground: (game: IPausableGame) => StopWatching;
  /**
   * Called once when the app opens: sends what an earlier launch left queued
   * (CU-12) and refreshes levels and seed configuration (CU-15).
   */
  readonly onAppOpen: () => void;
  /** Observer: `listener` runs after new content is stored (CU-15 step 6); returns how to stop. */
  readonly onContentRefreshed: (listener: () => void) => () => void;
}

/** Optional overrides used in integration and navigation tests. */
export interface AppServiceDependencies {
  /** The local database (D-06); the phone's SQLite file by default. */
  readonly database?: ISqlDatabase;
  /** The saved progress; logging out erases it too (RN-42). */
  readonly progress?: IProgressRepository & IAccountLocalData;
  /** The levels bundled with the app; the downloaded ones are added (RN-38). */
  readonly levels?: Pick<ILevelRepository<LevelDefinition>, 'findByGame'>;
  readonly seedConfigs?: ISeedConfigRepository;
  readonly levelApi?: ILevelCatalogApi;
  readonly seedConfigApi?: ISeedConfigApi;
  /** The server's board config (#348); offline when no API URL is set. */
  readonly boardConfigApi?: IBoardConfigApi;
  /** Validators of downloaded levels by variant (D-16, CU-15 A2). */
  readonly levelValidators?: ReadonlyMap<GameId, ILevelValidator>;
  readonly auth?: IAuthService & IAccountRegistration & ISessionRenewal;
  readonly authSessions?: IAuthSessionStore & ISessionProvider;
  readonly scoreApi?: IScoreApi;
  readonly ids?: IIdGenerator;
  readonly progressApi?: IProgressApi;
  readonly leaderboardApi?: ILeaderboardApi;
  readonly delay?: IDelay;
  /** The phone's preferred languages (RN-41); `expo-localization` by default. */
  readonly deviceLanguage?: IDeviceLanguage;
  /** Audio playback adapter (RF-18); `expo-audio` by default. */
  readonly audioPlayer?: IAudioPlayer;
  /** When the app goes to the background (CU-06); React Native's `AppState` by default. */
  readonly appActivity?: IAppActivity;
  /** Structured logger for aspects, event bus and game listeners; `console` by default. */
  readonly logger?: ILogger;
  /** The variants of the app; `appVariants` by default. */
  readonly variants?: (wiring: VariantWiring) => readonly VariantRegistration[];
}

/**
 * Builds the game commands of a variant (moves and pause) with their aspects: exceptions become
 * `Left` and the log gets the game and the outcome, never the move or the
 * state (HU11). Each variant asks for its own, typed with its move and state.
 */
export interface GameCommandServices {
  applyMove<
    TMove,
    TState extends GameState,
    TReason extends string,
    TEvent extends DomainEvent,
  >(): CommandService<
    ApplyMoveInput<TMove, TState, TReason, TEvent>,
    ApplyMoveOutput<TState, TReason, TEvent>
  >;
  undoMove<TState extends GameState>(): CommandService<
    UndoMoveInput<TState>,
    UndoMoveOutput<TState>
  >;
  redoMove<TState extends GameState>(): CommandService<
    RedoMoveInput<TState>,
    RedoMoveOutput<TState>
  >;
  pauseGame(): CommandService<PauseGameInput, PauseGameOutput>;
}

function createGameCommandServices(
  logger: ILogger,
  clock: IClock,
): GameCommandServices {
  return {
    applyMove: () =>
      new LoggingCommandServiceDecorator(
        'ApplyMove',
        new ExceptionHandlingCommandServiceDecorator(new ApplyMoveUseCase()),
        logger,
        clock,
        {
          input: ({ gameId }) => ({ gameId }),
          output: ({ result, status }) => ({ result: result.kind, status }),
        },
      ),
    undoMove: () =>
      new LoggingCommandServiceDecorator(
        'UndoMove',
        new ExceptionHandlingCommandServiceDecorator(new UndoMoveUseCase()),
        logger,
        clock,
        {
          input: ({ gameId }) => ({ gameId }),
          output: ({ undone, status }) => ({ undone, status }),
        },
      ),
    redoMove: () =>
      new LoggingCommandServiceDecorator(
        'RedoMove',
        new ExceptionHandlingCommandServiceDecorator(new RedoMoveUseCase()),
        logger,
        clock,
        {
          input: ({ gameId }) => ({ gameId }),
          output: ({ redone, status }) => ({ redone, status }),
        },
      ),
    pauseGame: () =>
      new LoggingCommandServiceDecorator(
        'PauseGame',
        new ExceptionHandlingCommandServiceDecorator(new PauseGameUseCase()),
        logger,
        clock,
        {
          input: ({ gameId, action }) => ({ gameId, action }),
          output: ({ status }) => ({ status }),
        },
      ),
  };
}

/**
 * The shared services a variant's registration receives from the composition
 * root to build its presenter and its game screen.
 */
export interface VariantWiring {
  /** Saves the result, queues the score and the sync (CU-07), with its aspects. */
  readonly finishGame: AsyncCommandService<FinishGameCommand, FinishGameOutput>;
  /** The game commands (moves CU-02, CU-04, CU-05; pause CU-06), logged, one wrapped service per call. */
  readonly commands: GameCommandServices;
  readonly createBoardProjection: BoardProjectionFactory<HexCoord>;
  /**
   * The board radius the content refresh cached for the game (#348);
   * `undefined`, the default board, when none is cached or it cannot be read.
   */
  readonly loadBoardRadius: (gameId: GameId) => Promise<number | undefined>;
  /**
   * The saved high score of a game, or `undefined` when it cannot be read;
   * the presenter announces a new record against it during the game.
   */
  readonly loadHighScore: (gameId: GameId) => Promise<number | undefined>;
  /**
   * Builds the wrapped CU-01 service of one variant, over the factory the
   * variant registers: it checks the level and its lock, draws the seed
   * (RN-05, RN-19, RN-25) and starts the engine, logged as `StartGame`.
   */
  readonly startGame: <TSession extends IGameSession, TOptions = undefined>(
    factory: IVariantFactory<TSession, TOptions>,
  ) => StartGameService<TSession, TOptions>;
  /** Audio playback adapter for move effects (RF-18). */
  readonly audioPlayer: IAudioPlayer;
  /** Reports listener errors to the app logger so a faulty listener never freezes a game. */
  readonly onListenerError: ListenerErrorHandler;
  readonly texts: ITextSource;
}

/**
 * One variant of the app: its domain factory and its game screen, registered
 * together under the factory's `gameId`, so a variant can never have one
 * without the other.
 */
export interface VariantRegistration {
  readonly factory: RegisteredVariantFactory;
  readonly screen: GameScreen;
  /** The levels bundled with the app (RN-38); none when omitted. */
  readonly bundledLevels?: readonly LevelDefinition[];
  /**
   * Checks the variant's downloaded levels (D-16, CU-15 A2). A level-based
   * variant without one gets none of them: they are rejected and logged,
   * never stored unchecked.
   */
  readonly levelValidator?: ILevelValidator;
  /**
   * The demo the main menu plays on the variant's card (#118); the card
   * keeps its placeholder when omitted.
   */
  readonly demo?: DemoFactory;
}

/** Used when no API URL is configured: every account action is `unavailable`. */
const OFFLINE_AUTH: IAuthService & IAccountRegistration & ISessionRenewal = {
  login: () => Promise.resolve({ status: 'unavailable' }),
  register: () => Promise.resolve({ status: 'unavailable' }),
  renew: () => Promise.resolve({ status: 'unavailable' }),
};

/** Used when no API URL is configured: scores stay queued. */
const OFFLINE_SCORES: IScoreApi = {
  submit: () => Promise.resolve('retry-later'),
};

/** Used when no API URL is configured: progress stays queued. */
const OFFLINE_PROGRESS: IProgressApi = {
  push: () => Promise.resolve({ status: 'retry-later' }),
  pull: () => Promise.resolve({ status: 'retry-later' }),
};

/** Used when no API URL is configured: no new levels arrive. */
const OFFLINE_LEVELS: ILevelCatalogApi = {
  fetchAfter: () => Promise.resolve({ status: 'unavailable' }),
};

/** Used when no API URL is configured: the stored seed configuration stays. */
const OFFLINE_SEED_CONFIG: ISeedConfigApi = {
  fetch: () => Promise.resolve({ status: 'unavailable' }),
};

/** Used when no API URL is configured: the cached board radius stays. */
const OFFLINE_BOARD_CONFIG: IBoardConfigApi = {
  fetch: () => Promise.resolve({ status: 'unavailable' }),
};

/** Used when no API URL is configured: every leaderboard read is offline. */
const OFFLINE_LEADERBOARD: ILeaderboardApi = {
  fetch: () => Promise.resolve({ status: 'unavailable' }),
};

/** Shared deadline for every API request (`api-contracts.md`). */
const API_TIMEOUT_MS = 10_000;

/** Short cache interval for the leaderboard aspect (CU-14, 1 minute). */
const LEADERBOARD_CACHE_TTL_MS = 60_000;

/**
 * Waits between progress sync attempts while the server cannot be reached
 * (CU-12 A1): about a minute in all, then the queue waits for the next
 * trigger (finishing a game, logging in, opening the app).
 */
const PROGRESS_SYNC_WAITS_MS = [2000, 4000, 8000, 16000, 32000];

/** The app accepts every role: player endpoints take any valid token. */
const APP_LOGIN_ROLES = ['player', 'admin'] as const;

/**
 * The variants of the app, each with its factory and its game screen
 * (RNF-01). Adding a fifth variant is one more entry here and one in
 * `MENU_VARIANTS` (docs/EXTENSIBILITY.md §3). Each screen factory receives
 * its own start function, so the presenter keeps its typed move.
 */
export function appVariants({
  finishGame,
  commands,
  createBoardProjection,
  loadBoardRadius,
  loadHighScore,
  startGame,
  audioPlayer,
  onListenerError,
  texts,
}: VariantWiring): readonly VariantRegistration[] {
  const linesFactory = new LinesVariantFactory();
  const mergeFactory = new MergeVariantFactory();
  const fitFactory = new FitVariantFactory(FIT_LEVELS);
  // Demos measure their board at cell size 1; the menu scales it.
  const unit = createBoardProjection({ x: 0, y: 0 }, 1);
  // Demos play with the move command but never log it: a looping demo
  // would flood the log.
  const linesDemoMove: LinesGameCommands<HexCoord>['apply'] = demoMove();
  const mergeDemoMove: MergeGameCommands<HexCoord>['apply'] = demoMove();
  const fitDemoMove: FitGameCommands<HexCoord>['apply'] = demoMove();
  const sortDemoMove: SortGameCommands<HexCoord>['apply'] = demoMove();
  return [
    {
      factory: linesFactory,
      screen: linesGameScreen({
        start: startLinesWith(
          finishGame,
          commands,
          audioPlayer,
          startGame(linesFactory),
          () => loadHighScore(linesFactory.gameId),
        ),
        createProjection: createBoardProjection,
      }),
      demo: () =>
        new DemoReplay(
          (seed) => createLinesGame(seed, { onListenerError }),
          LINES_DEMO_SCRIPT,
          linesCellRenderer,
          unit,
          'hexa-lines',
          linesDemoMove,
        ),
    },
    {
      factory: mergeFactory,
      screen: mergeGameScreen({
        start: startMergeWith(
          finishGame,
          commands,
          startGame(mergeFactory),
          () => loadHighScore(mergeFactory.gameId),
        ),
        loadBoardRadius: () => loadBoardRadius(mergeFactory.gameId),
        createProjection: createBoardProjection,
      }),
      demo: () =>
        new DemoReplay(
          (seed) => startMergeGame(seed, { onListenerError }),
          MERGE_DEMO_SCRIPT,
          mergeCellRenderer,
          unit,
          'hexa-merge',
          mergeDemoMove,
        ),
    },
    {
      factory: fitFactory,
      bundledLevels: FIT_LEVELS,
      levelValidator: createHexFitLevelValidator(),
      screen: fitGameScreen({
        start: startFitWith(
          finishGame,
          commands,
          audioPlayer,
          startGame(fitFactory),
          texts,
        ),
        createProjection: createBoardProjection,
      }),
      demo: () =>
        new DemoReplay(
          () => createFitDemo({ onListenerError }),
          FIT_DEMO_SCRIPT,
          fitCellRenderer,
          unit,
          'hexa-fit',
          fitDemoMove,
        ),
    },
    {
      factory: SORT_FACTORY,
      bundledLevels: SORT_LEVELS,
      levelValidator: createHexSortLevelValidator(),
      screen: sortGameScreen({
        start: startSortWith(
          finishGame,
          commands,
          audioPlayer,
          startGame(SORT_FACTORY),
          texts,
        ),
        createProjection: createBoardProjection,
      }),
      demo: () =>
        new DemoReplay(
          (seed) =>
            createHexSortGame(seed, SORT_DEMO_SPEC, { onListenerError }),
          SORT_DEMO_SCRIPT,
          sortCellRenderer,
          unit,
          'hexa-sort',
          sortDemoMove,
        ),
    },
  ];
}

/**
 * The clock every game's time is measured with (`PlayClock`, RN-07, RN-39):
 * monotonic, so changing the phone's time during a game never makes its
 * duration jump or go negative. Seeds still come from `Date.now`.
 */
const GAME_CLOCK: IClock = { now: () => performance.now() };

/** The wrapped CU-01 service of one variant: its session and start options keep their types. */
export type StartGameService<
  TSession extends IGameSession,
  TOptions = undefined,
> = AsyncCommandService<StartGameInput<TOptions>, StartGameOutput<TSession>>;

/**
 * How the app starts a Hexa Lines game through CU-01: with the seed the
 * admin fixed or a random one, and its end wired to `finishGame` (CU-07).
 */
export function startLinesWith(
  finishGame: VariantWiring['finishGame'],
  commands: GameCommandServices,
  audioPlayer: IAudioPlayer,
  startGame: StartGameService<LinesSession>,
  loadHighScore: () => Promise<number | undefined> = () =>
    Promise.resolve(undefined),
): () => Promise<Either<Error, LinesGamePresenter<HexCoord>>> {
  const linesCommands: LinesGameCommands<HexCoord> = {
    apply: commands.applyMove(),
    pause: commands.pauseGame(),
  };
  return async () => {
    const started = await startGame.execute({});
    const highScore = started.isRight() ? await loadHighScore() : undefined;
    return started.map(
      ({ engine }) =>
        new LinesGamePresenter(
          withMoveAudio(engine, audioPlayer),
          finishGame,
          linesCommands,
          GAME_CLOCK,
          highScore ?? null,
        ),
    );
  };
}

/**
 * How the app starts a Hexa Merge game through CU-01: with the seed the
 * admin fixed or a random one, on the board radius it is given, and its end
 * wired to `finishGame` (CU-07).
 */
export function startMergeWith(
  finishGame: VariantWiring['finishGame'],
  commands: GameCommandServices,
  startGame: StartGameService<MergeSession, MergeStartOptions>,
  loadHighScore: () => Promise<number | undefined> = () =>
    Promise.resolve(undefined),
): (
  options: MergeStartOptions,
) => Promise<Either<Error, MergeGamePresenter<HexCoord>>> {
  const mergeCommands: MergeGameCommands<HexCoord> = {
    apply: commands.applyMove(),
    pause: commands.pauseGame(),
    undo: commands.undoMove(),
  };
  return async (options) => {
    const started = await startGame.execute({ options });
    const highScore = started.isRight() ? await loadHighScore() : undefined;
    return started.map(
      ({ engine }) =>
        new MergeGamePresenter(
          engine,
          finishGame,
          mergeCommands,
          GAME_CLOCK,
          highScore ?? null,
        ),
    );
  };
}

/**
 * How the app starts a Hexa Fit level through CU-01: the level must exist and
 * be unlocked (RN-19, RN-25), and its end is wired to `finishGame` (CU-07).
 */
export function startFitWith(
  finishGame: VariantWiring['finishGame'],
  commands: GameCommandServices,
  audioPlayer: IAudioPlayer,
  startGame: StartGameService<FitSession>,
  texts?: ITextSource,
): (levelId: string) => Promise<Either<Error, FitGamePresenter<HexCoord>>> {
  const fitCommands: FitGameCommands<HexCoord> = {
    apply: commands.applyMove(),
    undo: commands.undoMove(),
    redo: commands.redoMove(),
    pause: commands.pauseGame(),
  };
  return async (levelId) => {
    const started = await startGame.execute({ levelId });
    return started.map(
      ({ engine }) =>
        new FitGamePresenter(
          withMoveAudio(engine, audioPlayer, true),
          levelId,
          finishGame,
          fitCommands,
          GAME_CLOCK,
          texts,
        ),
    );
  };
}

/**
 * How the app starts a Hexa Sort level through CU-01: the level must exist
 * and be unlocked (RN-19, RN-25), with the seed the admin fixed for it or a
 * random one, and its end wired to `finishGame` (CU-07).
 */
export function startSortWith(
  finishGame: VariantWiring['finishGame'],
  commands: GameCommandServices,
  audioPlayer: IAudioPlayer,
  startGame: StartGameService<SortSession>,
  texts?: ITextSource,
): (levelId: string) => Promise<Either<Error, SortGamePresenter<HexCoord>>> {
  const sortCommands: SortGameCommands<HexCoord> = {
    apply: commands.applyMove(),
    pause: commands.pauseGame(),
  };
  return async (levelId) => {
    const started = await startGame.execute({ levelId });
    return started.map(
      ({ engine, level }) =>
        new SortGamePresenter(
          withMoveAudio(engine, audioPlayer),
          levelId,
          SORT_FACTORY.readLevel(level).goalTarget,
          finishGame,
          sortCommands,
          GAME_CLOCK,
          texts,
        ),
    );
  };
}

/**
 * The move command a menu demo plays with: it turns a throwing rule into
 * `Left` but is not logged, so the looping demo never floods the log.
 */
function demoMove<
  TMove,
  TState extends GameState,
  TReason extends string,
  TEvent extends DomainEvent,
>(): CommandService<
  ApplyMoveInput<TMove, TState, TReason, TEvent>,
  ApplyMoveOutput<TState, TReason, TEvent>
> {
  return new ExceptionHandlingCommandServiceDecorator(
    new ApplyMoveUseCase<TMove, TState, TReason, TEvent>(),
  );
}

function logListenerError(logger: ILogger): ListenerErrorHandler {
  return (error, event) => {
    logger.error('Game listener failed', {
      type: event.type,
      error: String(error),
    });
  };
}

/**
 * Composition root: the only file in `frameworks/` that instantiates adapters
 * and wires use cases with their repositories (DIP).
 */
export function createAppServices(
  deps: AppServiceDependencies = {},
): AppServices {
  // One database file for progress and the score outbox, migrated once.
  const schema = new SqliteSchema(deps.database ?? new ExpoSqliteDatabase());

  // Bundled levels first, then the ones downloaded by the content refresh.
  // The bundled ones come from the variant registrations, below.
  const bundledLevels = new Map<GameId, readonly LevelDefinition[]>();
  const storage = createSessionStorage({
    open: () => schema.open(),
    persisted: {
      progress: new SqliteProgressRepository(schema),
      levels: new SqliteLevelStore(schema),
      seedConfigs: new SqliteSeedConfigStore(schema),
      boardConfigs: new SqliteBoardConfigStore(schema),
      pendingScores: new SqlitePendingScoreStore(schema),
      pendingProgressSyncs: new SqlitePendingProgressSyncStore(schema),
      languageSettings: new SqliteSettingsStore(schema),
      audioSettings: new SqliteAudioSettingsStore(schema),
      hapticsSettings: new SqliteHapticsSettingStore(schema),
    },
    web: process.env.EXPO_OS === 'web',
  });
  const progress = deps.progress ?? storage.progress;
  const levels = new CombinedLevelRepository<LevelDefinition>(
    deps.levels ?? {
      findByGame: (gameId) => Promise.resolve(bundledLevels.get(gameId) ?? []),
    },
    storage.levels,
  );
  // Games start from the last downloaded seed configuration (CU-01 step 4).
  const seedConfigs = deps.seedConfigs ?? storage.seedConfigs;
  const logger = deps.logger ?? console;
  const clock = { now: Date.now };
  // A failing repository is reported as a Left, so the screens show the error.
  const loadSummary = new AsyncLoggingCommandServiceDecorator(
    'LoadProgressSummary',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadProgressSummaryUseCase({ progress }),
    ),
    logger,
    clock,
    {
      input: ({ gameIds }) => ({ gameIds }),
      output: (summaries) => ({ count: summaries.length }),
    },
  );
  const loadLevels = new AsyncLoggingCommandServiceDecorator(
    'LoadLevels',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadLevelsUseCase({ levels, progress }),
    ),
    logger,
    clock,
    {
      input: ({ gameId }) => ({ gameId }),
      output: ({ levels: entries }) => ({ levels: entries.length }),
    },
  );
  // Every presenter reads its texts from here, in the current language.
  const texts = new LanguageTexts();
  const mainMenu = new MainMenuPresenter(loadSummary, MENU_VARIANTS, texts);
  const gameResult = new GameResultPresenter(texts);
  // Filled below from the variant registrations, before any game starts.
  const factories = new VariantFactoryRegistry();
  const authSessions =
    deps.authSessions ?? new SecureStoreAuthSessionStore(clock);
  const events = new InMemoryEventBus(logger);
  const pendingScores = storage.pendingScores;
  const pendingProgressSyncs = storage.pendingProgressSyncs;
  const audioPlayer = deps.audioPlayer ?? new ExpoAudioPlayer();
  const { settings, loadLanguage, loadAudioSettings, loadPlacementHaptics } =
    createSettings({
      languageStore: storage.languageSettings,
      audioStore: storage.audioSettings,
      hapticsStore: storage.hapticsSettings,
      device: deps.deviceLanguage ?? new ExpoDeviceLanguage(),
      audio: audioPlayer,
      texts,
      events,
      logger,
      clock,
    });
  const httpClient = configuredHttpClient();
  const { scoreQueue, submitPendingScores } = createScoreQueue(
    pendingScores,
    deps.scoreApi ??
      (httpClient === undefined
        ? OFFLINE_SCORES
        : new HttpScoreApi(httpClient)),
    deps.ids ?? new ExpoCryptoIdGenerator(),
    authSessions,
    logger,
    clock,
  );
  const progressUpdates = new ProgressUpdateQueue();
  const { progressSyncQueue, syncProgress, syncProgressOnce, pullProgress } =
    createProgressSync(
      pendingProgressSyncs,
      progress,
      deps.progressApi ??
        (httpClient === undefined
          ? OFFLINE_PROGRESS
          : new HttpProgressApi(httpClient)),
      deps.delay ?? new TimeoutDelay(),
      authSessions,
      progressUpdates,
      logger,
      clock,
    );
  // Logging out sends what is queued, then erases every store of account
  // data (RN-42). The progress store erases all saved progress: it is the
  // account's, since a guest's was merged in when logging in.
  const logout = new AsyncLoggingCommandServiceDecorator(
    'Logout',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LogoutUseCase({
        sessions: authSessions,
        sendQueued: [submitPendingScores, syncProgressOnce],
        localData: [pendingScores, pendingProgressSyncs, progress],
      }),
    ),
    logger,
    clock,
    { output: (result) => ({ ...result }) },
  );
  const auth =
    deps.auth ??
    (httpClient === undefined ? OFFLINE_AUTH : new HttpAuthService(httpClient));
  // CU-11 automatic renewal (RNF-10): keeps only the status in logs (decision 22).
  const renewSession = new AsyncLoggingCommandServiceDecorator(
    'RenewSession',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new RenewSessionUseCase({ auth, sessions: authSessions }),
    ),
    logger,
    clock,
    { output: ({ status }) => ({ status }) },
  );
  const account = createAccountPresenter(
    auth,
    authSessions,
    logout,
    events,
    logger,
    clock,
    texts,
  );
  const { leaderboard, clearLeaderboardCache } = createLeaderboardPresenter(
    deps.leaderboardApi ??
      (httpClient === undefined
        ? OFFLINE_LEADERBOARD
        : new HttpLeaderboardApi(httpClient)),
    authSessions,
    loadLevels,
    logger,
    clock,
    texts,
  );
  // A new session sends what that account left queued, brings its progress
  // from other phones and drops any table cached for a previous account
  // (CU-11, CU-13, CU-14, Observer).
  events.subscribe('SessionStarted', () => {
    clearLeaderboardCache();
    void submitPendingScores.execute(undefined);
    void pullProgress.execute(undefined);
  });
  const commands = createGameCommandServices(logger, clock);
  const finishGame = createFinishGame({
    factories,
    progress,
    sessions: authSessions,
    scoreQueue,
    progressSyncQueue,
    eventBus: events,
    progressUpdates,
    logger,
    clock,
  });
  // A failing seed lookup never blocks a game: it starts with a random seed.
  const loadFixedSeed = new AsyncLoggingCommandServiceDecorator(
    'LoadFixedSeed',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadFixedSeedUseCase(seedConfigs),
    ),
    logger,
    clock,
    {
      input: ({ variant, levelId }) => ({ gameId: variant.gameId, levelId }),
      output: (seed) => ({ fixed: seed !== undefined }),
    },
  );
  // A failing board radius lookup never blocks a game: it starts on the
  // default board (#348).
  const loadBoardRadius = new AsyncLoggingCommandServiceDecorator(
    'LoadBoardRadius',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadBoardRadiusUseCase(storage.boardConfigs),
    ),
    logger,
    clock,
    {
      input: (gameId) => ({ gameId }),
      output: (radius) => ({ cached: radius !== undefined }),
    },
  );
  const onListenerError = logListenerError(logger);
  // Each variant registers its factory and its screen together (#241).
  const loadHighScore = async (gameId: GameId) =>
    (await loadSummary.execute({ gameIds: [gameId] })).fold(
      () => undefined,
      ([summary]) => summary?.highScore,
    );
  const registrations = (deps.variants ?? appVariants)({
    finishGame,
    commands,
    texts,
    createBoardProjection: (origin, size) =>
      new HexBoardProjection(origin, size),
    startGame: (factory) =>
      new AsyncLoggingCommandServiceDecorator(
        'StartGame',
        new AsyncExceptionHandlingCommandServiceDecorator(
          new StartGameUseCase({
            factory,
            levels,
            progress,
            fixedSeed: loadFixedSeed,
            seedGenerator: new ClockSeedGenerator(clock),
            onListenerError,
          }),
        ),
        logger,
        clock,
        {
          input: ({ levelId }) => ({ levelId }),
          output: ({ gameId, levelId, seed }) => ({ gameId, levelId, seed }),
        },
      ),
    loadBoardRadius: async (gameId) => {
      const outcome = await loadBoardRadius.execute(gameId);
      return outcome.fold(
        () => undefined,
        (radius) => radius,
      );
    },
    loadHighScore,
    audioPlayer,
    onListenerError,
  });
  // Each variant brings its own data: bundled levels and level validator.
  const gameScreens = new GameScreenRegistry();
  const menuDemos = new MenuDemoRegistry();
  const levelValidators = new Map<GameId, ILevelValidator>();
  for (const registration of registrations) {
    const { factory, screen, levelValidator, demo } = registration;
    factories.register(factory);
    gameScreens.register(factory.gameId, screen);
    if (demo !== undefined) menuDemos.register(factory.gameId, demo);
    bundledLevels.set(factory.gameId, registration.bundledLevels ?? []);
    if (levelValidator !== undefined)
      levelValidators.set(factory.gameId, levelValidator);
  }
  // Watching never blocks a game: if it fails, the game just is not paused.
  const pauseOnBackground = new LoggingCommandServiceDecorator(
    'PauseOnBackground',
    new ExceptionHandlingCommandServiceDecorator(
      new PauseOnBackgroundUseCase(
        deps.appActivity ?? new ReactNativeAppActivity(),
      ),
    ),
    logger,
    clock,
  );
  // One list for the registries and the content refresh, so they never drift.
  const variants = registrations.map(({ factory }) => factory);
  const refreshContent = createContentRefresh({
    variants,
    levelApi:
      deps.levelApi ??
      (httpClient === undefined
        ? OFFLINE_LEVELS
        : new HttpLevelCatalogApi(httpClient)),
    levels: storage.levels,
    validators: deps.levelValidators ?? levelValidators,
    seedApi:
      deps.seedConfigApi ??
      (httpClient === undefined
        ? OFFLINE_SEED_CONFIG
        : new HttpSeedConfigReader(httpClient)),
    seedConfigs: storage.seedConfigs,
    boardApi:
      deps.boardConfigApi ??
      (httpClient === undefined
        ? OFFLINE_BOARD_CONFIG
        : new HttpBoardConfigReader(httpClient)),
    boardConfigs: storage.boardConfigs,
    events,
    logger,
    clock,
  });
  return {
    mainMenu,
    gameResult,
    loadHighScore,
    audioPlayer,
    account,
    leaderboard,
    settings,
    texts,
    loadLanguage,
    loadAudioSettings,
    loadPlacementHaptics,
    loadLevels,
    sessionOnlyProgress: storage.sessionOnly,
    gameScreens,
    menuDemos,
    watchBackground: (game) =>
      pauseOnBackground.execute(game).fold(
        () => () => undefined,
        (stop) => stop,
      ),
    onAppOpen: () => {
      void renewSession.execute(undefined).finally(() => {
        void syncProgress.execute(undefined);
      });
      void refreshContent.execute(undefined);
    },
    onContentRefreshed: (listener) =>
      events.subscribe('ContentRefreshed', listener),
  };
}

/**
 * Wires the end of a game (CU-07) with logging and exception handling. The
 * log keeps only the variant, the reason and whether saving failed.
 */
function createFinishGame({
  clock,
  ...deps
}: FinishGameDeps & { readonly clock: IClock }): AsyncCommandService<
  FinishGameCommand,
  FinishGameOutput
> {
  return new AsyncLoggingCommandServiceDecorator(
    'FinishGame',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new FinishGameUseCase(deps),
    ),
    deps.logger,
    clock,
    {
      input: ({ gameId, reason }) => ({ gameId, reason }),
      output: ({ saveFailed }) => ({ saveFailed }),
    },
  );
}

/**
 * Wires the account use cases (CU-10, CU-11) with their aspects. The log
 * keeps only the outcome's status: never the username, password or token
 * (decision 22).
 */
function createAccountPresenter(
  auth: IAuthService & IAccountRegistration,
  sessions: IAuthSessionStore,
  logout: AsyncCommandService<LogoutCommand, LogoutResult>,
  events: IEventBus,
  logger: ILogger,
  clock: IClock,
  texts: LanguageTexts,
): AccountPresenter {
  const describe = { output: ({ status }: { status: string }) => ({ status }) };
  const login = new AsyncLoggingCommandServiceDecorator(
    'Login',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoginUseCase(auth, APP_LOGIN_ROLES, sessions, events),
    ),
    logger,
    clock,
    describe,
  );
  const register = new AsyncLoggingCommandServiceDecorator(
    'RegisterUser',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new RegisterUserUseCase(auth, sessions, events),
    ),
    logger,
    clock,
    describe,
  );
  return new AccountPresenter({
    login,
    register,
    logout,
    sessions,
    texts,
  });
}

/**
 * Wires the score outbox (CU-13): finishing a game queues the score and
 * starts sending it. Returns the submission too, so the caller can run it on
 * other triggers. The log keeps only the counts.
 */
function createScoreQueue(
  pending: IPendingScoreStore,
  api: IScoreApi,
  ids: IIdGenerator,
  sessions: IAuthSessionStore,
  logger: ILogger,
  clock: IClock,
): {
  readonly scoreQueue: ScoreSubmissionQueue;
  readonly submitPendingScores: AsyncCommandService<
    void,
    SubmitPendingScoresReport
  >;
} {
  const submit = new AsyncLoggingCommandServiceDecorator(
    'SubmitPendingScores',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new SubmitPendingScoresUseCase({ pending, api, sessions, logger }),
    ),
    logger,
    clock,
    { output: (report) => ({ ...report }) },
  );
  return {
    scoreQueue: new ScoreSubmissionQueue({
      pending,
      ids,
      clock,
      submit,
    }),
    submitPendingScores: submit,
  };
}

/**
 * Wires the progress sync (CU-12): the queue the finish of a game feeds, the
 * sync wrapped in its aspects (logging, exception handling, one cycle at a
 * time, retries with growing waits while the server is unreachable) and the
 * pull run when a
 * session starts. `syncProgressOnce` is the same sync with a single attempt,
 * for logging out: the player waits for it, so it must not retry for a
 * minute (CU-11 A3).
 */
function createProgressSync(
  pending: IPendingProgressSyncStore,
  progress: IProgressRepository,
  api: IProgressApi,
  delay: IDelay,
  sessions: IAuthSessionStore,
  progressUpdates: ProgressUpdateQueue,
  logger: ILogger,
  clock: IClock,
): {
  readonly progressSyncQueue: ProgressSyncQueue;
  readonly syncProgress: AsyncCommandService<void, SyncProgressReport>;
  readonly syncProgressOnce: AsyncCommandService<void, SyncProgressReport>;
  readonly pullProgress: AsyncCommandService<void, unknown>;
} {
  // One instance: it already runs one sync at a time, whoever calls it.
  const sync = new SyncProgressUseCase({
    pending,
    progress,
    api,
    sessions,
    logger,
    progressUpdates,
  });
  const syncProgress = new AsyncLoggingCommandServiceDecorator(
    'SyncProgress',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new AsyncCoalescingCommandServiceDecorator(
        new AsyncRetryCommandServiceDecorator(sync, delay, {
          waitsMs: PROGRESS_SYNC_WAITS_MS,
          shouldRetry: (result) =>
            result.isRight() && result.value.unreachable > 0,
        }),
      ),
    ),
    logger,
    clock,
    { output: (report) => ({ ...report }) },
  );
  const syncProgressOnce = new AsyncLoggingCommandServiceDecorator(
    'SyncProgressBeforeLogout',
    new AsyncExceptionHandlingCommandServiceDecorator(sync),
    logger,
    clock,
    { output: (report) => ({ ...report }) },
  );
  const pullProgress = new AsyncLoggingCommandServiceDecorator(
    'PullProgress',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new PullProgressUseCase({
        progress,
        pending,
        api,
        sessions,
        gameIds: MENU_VARIANTS.map((variant) => variant.gameId),
        sync: syncProgress,
        progressUpdates,
      }),
    ),
    logger,
    clock,
    { output: (report) => ({ ...report }) },
  );
  return {
    progressSyncQueue: new ProgressSyncQueue({
      pending,
      sync: syncProgress,
    }),
    syncProgress,
    syncProgressOnce,
    pullProgress,
  };
}

/**
 * Wires the leaderboard (CU-14): logging, exception handling, authorization
 * (RN-35, outside the cache so logging out never shows a cached table) and
 * the short-lived cache. Only `ok` results are cached.
 */
function createLeaderboardPresenter(
  api: ILeaderboardApi,
  sessions: IAuthSessionStore & ISessionProvider,
  loadLevels: AsyncCommandService<LoadLevelsInput, LevelSelection>,
  logger: ILogger,
  clock: IClock,
  texts: LanguageTexts,
): {
  readonly leaderboard: LeaderboardPresenter;
  readonly clearLeaderboardCache: () => void;
} {
  const cache = new AsyncCachingCommandServiceDecorator(
    new GetLeaderboardUseCase({ api, sessions }),
    clock,
    {
      ttlMs: LEADERBOARD_CACHE_TTL_MS,
      keyOf: ({ gameId, levelId }) => `${gameId}\0${levelId ?? ''}`,
      shouldCache: (result) => result.status === 'ok',
    },
  );
  const getLeaderboard = new AsyncLoggingCommandServiceDecorator(
    'GetLeaderboard',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new AsyncAuthorizationCommandServiceDecorator(cache, sessions, () => ({
        status: 'guest' as const,
      })),
    ),
    logger,
    clock,
    {
      input: ({ gameId, levelId }) => ({ gameId, levelId }),
      output: ({ status }) => ({ status }),
    },
  );
  return {
    leaderboard: new LeaderboardPresenter({
      getLeaderboard,
      loadLevels,
      variants: MENU_VARIANTS,
      texts,
    }),
    clearLeaderboardCache: () => cache.clear(),
  };
}

/**
 * Wires the content refresh (CU-15) with logging and exception handling. The
 * log keeps only the counts.
 */
function createContentRefresh({
  clock,
  ...deps
}: ConstructorParameters<typeof RefreshContentUseCase>[0] & {
  readonly clock: IClock;
}): AsyncCommandService<void, RefreshContentReport> {
  return new AsyncLoggingCommandServiceDecorator(
    'RefreshContent',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new RefreshContentUseCase(deps),
    ),
    deps.logger,
    clock,
    { output: (report) => ({ ...report }) },
  );
}

const LEGACY_PLACEMENT_HAPTICS_KEY = 'hexahub.placement-haptics';

interface SettingsWiringDeps {
  readonly languageStore: ILanguageSettingStore;
  readonly audioStore: IAudioSettingsStore;
  readonly hapticsStore: IHapticsSettingStore;
  readonly device: IDeviceLanguage;
  readonly audio: IAudioPlayer;
  readonly texts: LanguageTexts;
  readonly events: InMemoryEventBus;
  readonly logger: ILogger;
  readonly clock: IClock;
}

function isAudioSettings(value: unknown): value is AudioSettings {
  return (
    typeof value === 'object' &&
    value !== null &&
    'soundEffectsEnabled' in value &&
    typeof value.soundEffectsEnabled === 'boolean' &&
    'musicEnabled' in value &&
    typeof value.musicEnabled === 'boolean' &&
    'effectsVolume' in value &&
    isVolume(value.effectsVolume) &&
    'musicVolume' in value &&
    isVolume(value.musicVolume)
  );
}

function withMoveAudio<TSession extends Pick<IGameSession, 'subscribe'>>(
  session: TSession,
  audio: IAudioPlayer,
  fitPlacementSound = false,
): TSession {
  session.subscribe((event) => {
    if (event.type !== 'MoveApplied') return;
    const move = 'move' in event ? event.move : undefined;
    if (
      typeof move === 'object' &&
      move !== null &&
      'kind' in move &&
      move.kind === 'rotate'
    )
      return;
    const placedFitPiece =
      fitPlacementSound &&
      typeof move === 'object' &&
      move !== null &&
      'kind' in move &&
      (move.kind === 'place' || move.kind === 'relocate');
    audio.playEffect(placedFitPiece ? 'fit-place' : 'move');
  });
  return session;
}

/**
 * Wires language and audio settings (CU-09, HU05, HU06): loading them on
 * startup and updating them from settings, with logging and exception handling.
 * Observers update texts, presenter state, and sound effects immediately.
 */
function createSettings({
  languageStore,
  audioStore,
  hapticsStore,
  device,
  audio,
  texts,
  events,
  logger,
  clock,
}: SettingsWiringDeps): {
  readonly settings: SettingsPresenter;
  readonly loadLanguage: () => Promise<void>;
  readonly loadAudioSettings: () => Promise<void>;
  readonly loadPlacementHaptics: () => Promise<void>;
} {
  const loadLanguageUseCase = new AsyncLoggingCommandServiceDecorator(
    'LoadLanguage',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadLanguageUseCase({ settings: languageStore, device }),
    ),
    logger,
    clock,
    { output: (language) => ({ language }) },
  );
  const changeLanguage = new AsyncLoggingCommandServiceDecorator(
    'ChangeLanguage',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new ChangeLanguageUseCase({ settings: languageStore, events }),
    ),
    logger,
    clock,
    {
      input: ({ language }) => ({ language }),
      output: (language) => ({ language }),
    },
  );
  const loadAudioUseCase = new AsyncLoggingCommandServiceDecorator(
    'LoadAudioSettings',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadAudioSettingsUseCase({ settings: audioStore, audio }),
    ),
    logger,
    clock,
    { output: (audioSettings) => ({ ...audioSettings }) },
  );
  const updateAudioSettings = new AsyncLoggingCommandServiceDecorator(
    'UpdateAudioSettings',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new UpdateAudioSettingsUseCase({ settings: audioStore, audio, events }),
    ),
    logger,
    clock,
    {
      input: (audioSettings) => ({ ...audioSettings }),
      output: (audioSettings) => ({ ...audioSettings }),
    },
  );
  const loadHapticsUseCase = new AsyncLoggingCommandServiceDecorator(
    'LoadPlacementHaptics',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoadPlacementHapticsUseCase({
        settings: hapticsStore,
        legacyRead: async () => {
          const raw = await platformKeyValueStorage.getItemAsync(
            LEGACY_PLACEMENT_HAPTICS_KEY,
          );
          return raw === null ? null : raw !== 'off';
        },
      }),
    ),
    logger,
    clock,
    { output: (enabled) => ({ enabled }) },
  );
  const innerUpdateHaptics = new UpdatePlacementHapticsUseCase({
    settings: hapticsStore,
  });
  const updatePlacementHaptics = new AsyncLoggingCommandServiceDecorator(
    'UpdatePlacementHaptics',
    new AsyncExceptionHandlingCommandServiceDecorator({
      execute: async (command: UpdatePlacementHapticsCommand) => {
        const outcome = await innerUpdateHaptics.execute(command);
        if (outcome.isRight()) syncPlacementHaptics(outcome.value);
        return outcome;
      },
    }),
    logger,
    clock,
    {
      input: ({ enabled }) => ({ enabled }),
      output: (enabled) => ({ enabled }),
    },
  );
  const settings = new SettingsPresenter({
    changeLanguage,
    updateAudioSettings,
    updatePlacementHaptics,
    previewAudioSettings: (settings) => audio.applySettings(settings),
    texts,
  });
  events.subscribe('LanguageChanged', (event) => {
    if ('language' in event && isSupportedLanguage(event.language))
      texts.use(event.language);
  });
  events.subscribe('AudioSettingsChanged', (event) => {
    if ('settings' in event && isAudioSettings(event.settings))
      settings.setAudioSettings(event.settings);
  });
  events.subscribe('GameFinished', (event) => {
    if ('reason' in event && event.reason === 'defeat')
      audio.playEffect('defeat');
  });
  return {
    settings,
    loadLanguage: async () => {
      const outcome = await loadLanguageUseCase
        .execute(undefined)
        .catch(() => null);
      if (outcome !== null && outcome.isRight()) texts.use(outcome.value);
    },
    loadAudioSettings: async () => {
      const outcome = await loadAudioUseCase
        .execute(undefined)
        .catch(() => null);
      if (outcome !== null && outcome.isRight()) {
        settings.setAudioSettings(outcome.value);
        return;
      }
      audio.applySettings(DEFAULT_AUDIO_SETTINGS);
      settings.setAudioSettings(DEFAULT_AUDIO_SETTINGS);
    },
    loadPlacementHaptics: async () => {
      const outcome = await loadHapticsUseCase
        .execute(undefined)
        .catch(() => null);
      const enabled =
        outcome !== null && outcome.isRight()
          ? outcome.value
          : DEFAULT_PLACEMENT_HAPTICS_ENABLED;
      syncPlacementHaptics(enabled);
      settings.setPlacementHapticsEnabled(enabled);
    },
  };
}

function configuredHttpClient(): HttpClient | undefined {
  const url: unknown = process.env.EXPO_PUBLIC_API_URL;
  return typeof url === 'string' && url.length > 0
    ? new HttpClient(url, API_TIMEOUT_MS)
    : undefined;
}
