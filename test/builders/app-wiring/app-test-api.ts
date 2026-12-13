import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { FitGamePresenter } from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { SortGamePresenter } from '@adapters/presentation/hexa-sort/sort-game-presenter';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { emptyProgress, type GameId } from '@domain/progress/player-progress';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { HexCoord } from '@domain/engine/hex/hex-coord';
import type { Either } from '@application/common/either';
import { LinesVariantFactory } from '@domain/variants/hexa-lines/lines-variant-factory';
import { MergeVariantFactory } from '@domain/variants/hexa-merge/merge-variant-factory';
import { FitVariantFactory } from '@domain/variants/hexa-fit/fit-variant-factory';
import type {
  IGameSession,
  IVariantFactory,
} from '@domain/engine/game/variant-factory';
import {
  type AppServiceDependencies,
  type StartGameService,
  startFitWith,
  startLinesWith,
  startMergeWith,
  startSortWith,
} from '@frameworks/composition-root';
import { FIT_FACTORY } from '@frameworks/fit-levels';
import { SORT_FACTORY } from '@frameworks/sort-levels';

import { RecordingAudioPlayer } from '../audio-settings/audio-fakes';
import { NOW } from '../auth-session/auth-session-mother';
import { FakeAppActivity } from '../fakes/fake-app-activity';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryProgressServer } from '../fakes/in-memory-progress-server';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { NodeSqliteDatabase } from '../fakes/node-sqlite-database';
import { RecordingLogger } from '../fakes/recording-logger';
import { SequentialIdGenerator } from '../fakes/sequential-id-generator';
import { RecordingAuthServer } from '../account/recording-auth-server';
import {
  ScriptedLevelCatalogApi,
  ScriptedSeedConfigApi,
} from '../content-refresh/content-servers';
import { FixedDeviceLanguage } from '../language/language-fakes';
import { InMemoryLeaderboardServer } from '../leaderboard/in-memory-leaderboard-server';
import { RecordingDelay } from '../retry/recording-delay';
import { type WiredApp, WiredAppMother } from './wired-app-mother';

/** How long, in real time, a test waits for the app before it fails. */
const MOST_MILLISECONDS_TO_WAIT = 1000;

/** The token of no account: the servers the app talks to never get a guest's. */
const NO_ACCOUNT_TOKEN = 'no-account';

/** Every timer API Jest can fake except `Date`, which is the one a test freezes. */
const ALL_BUT_DATE: NonNullable<FakeTimersConfig['doNotFake']> = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
];

/**
 * Shared part of the Testing APIs of the composition root (`createAppServices`).
 * `given` only records what the phone and the servers hold; `when` wires the
 * app on a real SQLite database in memory, with an offline fake for every
 * server and the recording logger and audio player, and acts through the
 * services the screens use; `then` checks the state the app ended in.
 *
 * The app reads the time through the `Date.now` it gets when it is created,
 * so `wire` freezes `Date` at `NOW` only while the app is created and
 * unfreezes it at once: every test lives at the same moment, and an account
 * session never expires under a test.
 */
export abstract class AppTestAPI {
  protected readonly logger = new RecordingLogger();
  protected readonly audioPlayer = new RecordingAudioPlayer();
  protected readonly database = new NodeSqliteDatabase();
  private wired: WiredApp | undefined;

  /** Closes the database the app ran on. */
  close(): void {
    this.database.close();
  }

  /** The app wired with `extra` over its offline defaults. */
  protected wire(extra: AppServiceDependencies = {}): WiredApp {
    this.wired = this.whileTheClockIsFrozen(() =>
      WiredAppMother.anApp(this.dependencies(extra)),
    );
    return this.wired;
  }

  /** The app with no server fake: it talks to the servers its own configuration gives it. */
  protected wireWithoutServers(): WiredApp {
    this.wired = this.whileTheClockIsFrozen(() =>
      WiredAppMother.anApp(this.phoneDependencies()),
    );
    return this.wired;
  }

  /** The app with only `levels` bundled for Hexa Fit. */
  protected wireWithFitLevels(
    levels: readonly LevelDefinition[],
    extra: AppServiceDependencies = {},
  ): WiredApp {
    this.wired = this.whileTheClockIsFrozen(() =>
      WiredAppMother.anAppWithFitLevels(this.dependencies(extra), levels),
    );
    return this.wired;
  }

  /** The app a `when` wired. */
  protected theApp(): WiredApp {
    if (this.wired === undefined) {
      throw new Error(`${this.constructor.name}: call a when…() method first`);
    }
    return this.wired;
  }

  /** The app a `when` wired, or `undefined` while none did. */
  protected theAppIfWired(): WiredApp | undefined {
    return this.wired;
  }

  /** A Hexa Lines game, started as the app starts it, through CU-01. */
  /** Waits until the game tells its screen how it ended (CU-07). */
  protected resultOf(game: {
    onFinished(listener: (result: FinishGameOutput) => void): () => void;
  }): Promise<FinishGameOutput> {
    return new Promise((resolve) => {
      game.onFinished(resolve);
    });
  }

  /** The app's CU-01 service for `factory`; a subclass may wrap it. */
  protected startServiceFor<
    TSession extends IGameSession,
    TOptions = undefined,
  >(
    factory: IVariantFactory<TSession, TOptions>,
  ): StartGameService<TSession, TOptions> {
    return this.theApp().wiring.startGame(factory);
  }

  protected async startLinesGame(): Promise<LinesGamePresenter<HexCoord>> {
    const { wiring } = this.theApp();
    return this.presenterOf(
      await startLinesWith(
        wiring.finishGame,
        wiring.commands,
        this.startServiceFor(new LinesVariantFactory()),
      )(),
    );
  }

  /** A Hexa Merge game, started as the app starts it, on `boardRadius` or the default board. */
  protected async startMergeGame(
    boardRadius?: number,
  ): Promise<MergeGamePresenter<HexCoord>> {
    const { wiring } = this.theApp();
    return this.presenterOf(
      await startMergeWith(
        wiring.finishGame,
        wiring.commands,
        this.startServiceFor(new MergeVariantFactory()),
      )({ boardRadius }),
    );
  }

  /**
   * The player already completed every level that comes before `level` in
   * the app's list, so `level` is unlocked (RN-19, RN-25). Written to the
   * same database the app runs on.
   */
  protected async completeTheLevelsBefore(
    gameId: GameId,
    level: LevelDefinition,
  ): Promise<void> {
    const { services } = this.theApp();
    if (services.loadLevels === undefined) {
      throw new Error('The app has no level list');
    }
    const listed = await services.loadLevels.execute({ gameId });
    const before = listed.fold(
      (error) => {
        throw error;
      },
      ({ levels }) => levels.filter(({ order }) => order < level.order),
    );
    const repository = new SqliteProgressRepository(
      new SqliteSchema(this.database),
    );
    const saved =
      (await repository.findByGame(gameId)) ?? emptyProgress(gameId);
    await repository.save({
      ...saved,
      levels: {
        ...saved.levels,
        ...Object.fromEntries(
          before.map(({ id }) => [
            id,
            { completed: true, bestScore: 1, stars: 1 },
          ]),
        ),
      },
    });
  }

  /** What the app does when a Hexa Sort level starts: `Left` when it cannot. */
  protected tryToStartSortLevel(
    levelId: string,
  ): Promise<Either<Error, SortGamePresenter<HexCoord>>> {
    const { wiring } = this.theApp();
    return startSortWith(
      wiring.finishGame,
      wiring.commands,
      this.startServiceFor(SORT_FACTORY),
      wiring.texts,
    )(levelId);
  }

  /** A Hexa Sort level, started as the app starts it. */
  protected async startSortLevel(
    level: LevelDefinition,
  ): Promise<SortGamePresenter<HexCoord>> {
    return this.presenterOf(await this.tryToStartSortLevel(level.id));
  }

  /** What the app does when a Hexa Fit level starts: `Left` when it cannot. */
  protected tryToStartFitLevel(
    levelId: string,
  ): Promise<Either<Error, FitGamePresenter<HexCoord>>> {
    const { wiring } = this.theApp();
    return startFitWith(
      wiring.finishGame,
      wiring.commands,
      this.startServiceFor(this.theFitFactory()),
      wiring.texts,
    )(levelId);
  }

  /** A Hexa Fit level, started as the app starts it, on the factory the app registered. */
  protected async startFitLevel(
    level: LevelDefinition,
  ): Promise<FitGamePresenter<HexCoord>> {
    return this.presenterOf(await this.tryToStartFitLevel(level.id));
  }

  /**
   * Places the first piece of the tray that fits anywhere on the board, and
   * tells whether one did. A placement the game refuses after its own
   * preview said it fits is a broken test, not a result.
   */
  protected placeFirstFittingLinesPiece(
    game: LinesGamePresenter<HexCoord>,
  ): boolean {
    const { board, tray } = game.view;
    const candidate = tray
      .flatMap((piece, slot) =>
        piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
      )
      .find(({ coord, slot }) => game.preview(slot, coord).valid);
    if (candidate === undefined) return false;
    if (!game.place(candidate.slot, candidate.coord)) {
      throw new Error('The game refused a placement its preview allowed');
    }
    game.resolutionDone();
    return true;
  }

  /**
   * Places the first piece that fits, turn after turn, until none of the
   * pieces in the tray fits anywhere, and tells how many it placed.
   */
  protected playLinesUntilNoPieceFits(
    game: LinesGamePresenter<HexCoord>,
  ): number {
    let placements = 0;
    while (this.placeFirstFittingLinesPiece(game)) placements += 1;
    return placements;
  }

  /**
   * Waits for `waiting` in real time and fails with `message` if it takes
   * longer than a second, instead of hanging until Jest's own timeout.
   */
  protected async orFailAfterAWhile<T>(
    waiting: Promise<T>,
    message: string,
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLate = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error(message)),
        MOST_MILLISECONDS_TO_WAIT,
      );
    });
    try {
      return await Promise.race([waiting, tooLate]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Opens the app and waits until the app says its content was refreshed. */
  protected async openingTheApp(): Promise<void> {
    const { services } = this.theApp();
    const refreshed = new Promise<void>((resolve) => {
      services.onContentRefreshed(resolve);
    });
    services.onAppOpen();
    await this.orFailAfterAWhile(
      refreshed,
      'The app never said its content was refreshed',
    );
  }

  /** Opens the app for a refresh that fires no event, and waits until it has run. */
  protected async openingTheAppWithoutARefreshEvent(): Promise<void> {
    const ran = this.logger.untilLogged('RefreshContent executed');
    this.theApp().services.onAppOpen();
    await this.orFailAfterAWhile(ran, 'The app never ran RefreshContent');
  }

  private presenterOf<T>(started: Either<Error, T>): T {
    if (started.isLeft()) {
      throw new Error(`The game did not start: ${started.value.message}`);
    }
    return started.value;
  }

  private theFitFactory(): FitVariantFactory {
    const registered = this.theApp().registrations.find(
      ({ factory }) => factory.gameId === FIT_FACTORY.gameId,
    )?.factory;
    if (!(registered instanceof FitVariantFactory)) {
      throw new Error('The app registered no Hexa Fit factory');
    }
    return registered;
  }

  private dependencies(extra: AppServiceDependencies): AppServiceDependencies {
    return {
      ...this.phoneDependencies(),
      levelApi: new ScriptedLevelCatalogApi([], false),
      seedConfigApi: new ScriptedSeedConfigApi([], false),
      progressApi: offlineProgressServer(),
      scoreApi: new InMemoryScoreServer(NO_ACCOUNT_TOKEN, ['retry-later']),
      leaderboardApi: new InMemoryLeaderboardServer(
        NO_ACCOUNT_TOKEN,
        'offline',
      ),
      auth: new RecordingAuthServer(
        { status: 'unavailable' },
        { status: 'unavailable' },
      ),
      ...extra,
    };
  }

  /** What belongs to the phone, not to the servers. */
  private phoneDependencies(): AppServiceDependencies {
    return {
      database: this.database,
      logger: this.logger,
      audioPlayer: this.audioPlayer,
      authSessions: new InMemoryAuthSessionStore(null),
      ids: new SequentialIdGenerator(),
      delay: new RecordingDelay(),
      deviceLanguage: new FixedDeviceLanguage(['en-US']),
      appActivity: new FakeAppActivity(),
    };
  }

  private whileTheClockIsFrozen<T>(build: () => T): T {
    jest.useFakeTimers({ now: NOW, doNotFake: ALL_BUT_DATE });
    try {
      return build();
    } finally {
      jest.useRealTimers();
    }
  }
}

function offlineProgressServer(): InMemoryProgressServer {
  const server = new InMemoryProgressServer(NO_ACCOUNT_TOKEN);
  server.answering('offline');
  return server;
}
