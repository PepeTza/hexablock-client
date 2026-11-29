import { HttpAuthService } from '@adapters/http/http-auth-service';
import { HttpSeedConfigReader } from '@adapters/http/http-seed-config-reader';
import { AccountPresenter } from '@adapters/presentation/account/account-presenter';
import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import { HexBoardProjection } from '@adapters/presentation/board/hex-board-projection';
import type { ISeedConfigRepository } from '@application/ports/seed-config-repository';
import { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import { AsyncExceptionHandlingCommandServiceDecorator } from '@application/aspects/exception-handling-decorator';
import { AsyncLoggingCommandServiceDecorator } from '@application/aspects/logging-use-case-decorator';
import { FinishGameUseCase } from '@application/use-cases/finish-game';
import { VariantFactoryRegistry } from '@domain/engine/game/variant-factory';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import { createLinesGame } from '@domain/variants/hexa-lines/lines-game';
import { LinesVariantFactory } from '@domain/variants/hexa-lines/lines-variant-factory';
import { startMergeGame } from '@domain/variants/hexa-merge/merge-game';
import { MergeVariantFactory } from '@domain/variants/hexa-merge/merge-variant-factory';
import { InMemoryProgressRepository } from '@adapters/persistence/in-memory-progress-repository';
import { GameResultPresenter } from '@adapters/presentation/game-result/game-result-presenter';
import { MainMenuPresenter } from '@adapters/presentation/main-menu/main-menu-presenter';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import type {
  IAccountRegistration,
  IAuthService,
} from '@application/ports/auth-service';
import type { IAuthSessionStore } from '@application/ports/auth-session-store';
import type { ILevelRepository } from '@application/ports/level-repository';
import type { IClock, ILogger } from '@application/ports/logger';
import type { IProgressRepository } from '@application/ports/progress-repository';
import type { ISessionProvider } from '@application/ports/session-provider';
import {
  LoadLevelsUseCase,
  type LevelSelection,
  type LoadLevelsInput,
} from '@application/use-cases/load-levels';
import { LoadProgressSummaryUseCase } from '@application/use-cases/load-progress-summary';
import { LoginUseCase } from '@application/use-cases/login';
import { LogoutUseCase } from '@application/use-cases/logout';
import { RegisterUserUseCase } from '@application/use-cases/register-user';
import type { AsyncCommandService } from '@application/use-cases/use-case';

import { FIT_DEMO_FACTORY, FIT_DEMO_ID, FIT_DEMO_LEVEL } from './fit-demo';
import { SecureStoreAuthSessionStore } from './storage/secure-store-auth-session-store';

/** Services exposed to UI screens through `ServicesProvider`. */
export interface AppServices {
  readonly mainMenu: MainMenuPresenter;
  readonly gameResult: GameResultPresenter;
  readonly account: AccountPresenter;
  readonly loadLevels?: AsyncCommandService<LoadLevelsInput, LevelSelection>;
  readonly createBoardProjection: BoardProjectionFactory<HexCoord>;
  readonly startFit: () => FitGamePresenter<HexCoord>;
  readonly startLines: (seed?: number) => LinesGamePresenter<HexCoord>;
  readonly startMerge: (seed?: number) => MergeGamePresenter<HexCoord>;
  readonly loadLinesSeed?: () => Promise<number | undefined>;
  readonly loadMergeSeed?: () => Promise<number | undefined>;
}

/** Optional overrides used in integration and navigation tests. */
export interface AppServiceDependencies {
  readonly progress?: IProgressRepository;
  readonly levels?: Pick<ILevelRepository, 'findByGame'>;
  readonly seedConfigs?: ISeedConfigRepository;
  readonly auth?: IAuthService & IAccountRegistration;
  readonly authSessions?: IAuthSessionStore & ISessionProvider;
}

/** Used when no API URL is configured: every account action is `unavailable`. */
const OFFLINE_AUTH: IAuthService & IAccountRegistration = {
  login: () => Promise.resolve({ status: 'unavailable' }),
  register: () => Promise.resolve({ status: 'unavailable' }),
};

/** No subscribers yet: the event bus adapter lands in the next commit (#75). */
const NO_EVENTS = { publish: () => undefined };

/** The app accepts every role: player endpoints take any valid token. */
const APP_LOGIN_ROLES = ['player', 'admin'] as const;

const DEFAULT_LEVELS: Pick<ILevelRepository, 'findByGame'> = {
  findByGame: (gameId) =>
    Promise.resolve(gameId === 'hexa-fit' ? [FIT_DEMO_LEVEL] : []),
};

/**
 * Composition root: the only file in `frameworks/` that instantiates adapters
 * and wires use cases with their repositories (DIP).
 */
export function createAppServices(
  deps: AppServiceDependencies = {},
): AppServices {
  const progress = deps.progress ?? new InMemoryProgressRepository();
  const levels = deps.levels ?? DEFAULT_LEVELS;
  const seedConfigs = deps.seedConfigs ?? configuredSeedReader();
  const loadSummary = new LoadProgressSummaryUseCase({ progress });
  const loadLevels = new LoadLevelsUseCase({ levels, progress });
  const mainMenu = new MainMenuPresenter(loadSummary, MENU_VARIANTS);
  const gameResult = new GameResultPresenter();
  const factories = new VariantFactoryRegistry();
  const linesFactory = new LinesVariantFactory();
  const mergeFactory = new MergeVariantFactory();
  factories.register(linesFactory.gameId, linesFactory);
  factories.register(mergeFactory.gameId, mergeFactory);
  factories.register(FIT_DEMO_FACTORY.gameId, FIT_DEMO_FACTORY);
  const logger = console;
  const clock = { now: Date.now };
  const authSessions =
    deps.authSessions ?? new SecureStoreAuthSessionStore(clock);
  const account = createAccountPresenter(
    deps.auth ?? configuredAuthService(),
    authSessions,
    logger,
    clock,
  );
  const finishGame = new AsyncLoggingCommandServiceDecorator(
    'FinishGame',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new FinishGameUseCase({
        factories,
        progress,
        sessions: authSessions,
        // Stubs until the queue adapters land (#75) and progress sync (#74).
        scoreQueue: { enqueue: () => Promise.resolve() },
        progressSyncQueue: { enqueue: () => Promise.resolve() },
        eventBus: { publish: () => undefined },
        logger,
      }),
    ),
    logger,
    clock,
    {
      input: ({ gameId, reason }) => ({ gameId, reason }),
      output: ({ saveFailed }) => ({ saveFailed }),
    },
  );
  const createBoardProjection: BoardProjectionFactory<HexCoord> = (
    origin,
    size,
  ) => new HexBoardProjection(origin, size);
  const startLines = (seed = Date.now() >>> 0) =>
    new LinesGamePresenter(createLinesGame(seed), finishGame, Date.now);
  const startMerge = (seed = Date.now() >>> 0) =>
    new MergeGamePresenter(startMergeGame(seed), finishGame, Date.now);
  const startFit = () =>
    new FitGamePresenter(
      FIT_DEMO_FACTORY.createEngine(),
      FIT_DEMO_ID,
      finishGame,
      () => performance.now(),
    );
  const loadSeedFor = (gameId: 'hexa-lines' | 'hexa-merge') =>
    seedConfigs
      ? async () => {
          const config = await seedConfigs.findSeedConfig(gameId);
          return config?.mode === 'fixed' ? config.value : undefined;
        }
      : undefined;
  const loadLinesSeed = loadSeedFor('hexa-lines');
  const loadMergeSeed = loadSeedFor('hexa-merge');
  return {
    mainMenu,
    gameResult,
    account,
    loadLevels,
    createBoardProjection,
    startLines,
    startMerge,
    startFit,
    loadLinesSeed,
    loadMergeSeed,
  };
}

/**
 * Wires the account use cases (CU-10, CU-11) with their aspects. The log
 * keeps only the outcome's status: never the username, password or token
 * (decision 22).
 */
function createAccountPresenter(
  auth: IAuthService & IAccountRegistration,
  sessions: IAuthSessionStore,
  logger: ILogger,
  clock: IClock,
): AccountPresenter {
  const describe = { output: ({ status }: { status: string }) => ({ status }) };
  const login = new AsyncLoggingCommandServiceDecorator(
    'Login',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LoginUseCase(auth, APP_LOGIN_ROLES, sessions, NO_EVENTS),
    ),
    logger,
    clock,
    describe,
  );
  const register = new AsyncLoggingCommandServiceDecorator(
    'RegisterUser',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new RegisterUserUseCase(auth, sessions, NO_EVENTS),
    ),
    logger,
    clock,
    describe,
  );
  const logout = new AsyncLoggingCommandServiceDecorator(
    'Logout',
    new AsyncExceptionHandlingCommandServiceDecorator(
      new LogoutUseCase(sessions),
    ),
    logger,
    clock,
  );
  return new AccountPresenter({ login, register, logout, sessions, clock });
}

function apiUrl(): string | undefined {
  const url: unknown = process.env.EXPO_PUBLIC_API_URL;
  return typeof url === 'string' && url.length > 0 ? url : undefined;
}

function configuredAuthService(): IAuthService & IAccountRegistration {
  const url = apiUrl();
  return url === undefined ? OFFLINE_AUTH : new HttpAuthService(url);
}

function configuredSeedReader(): ISeedConfigRepository | undefined {
  const url = apiUrl();
  return url === undefined ? undefined : new HttpSeedConfigReader(url);
}
