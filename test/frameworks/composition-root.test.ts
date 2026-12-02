import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { createAppServices } from '@frameworks/composition-root';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import { LevelBuilder } from '@domain/content/level-builder';
import { SORT_DEMO_FACTORY, SORT_DEMO_ID } from '@frameworks/sort-demo';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import { FakeAppActivity } from '@test/builders/game-session-test-builder';
import { playThrough } from '@test/builders/demo-test-builder';
import {
  aLevelBasedVariant,
  aLinesGameIn,
  aMergeGameIn,
  aSortGameIn,
  aWiredApp,
} from '@test/builders/app-services-test-builder';
import {
  A_VARIANT_WITH_A_SEED_PER_LEVEL,
  FakeSeedConfigRepository,
} from '@test/builders/seed-settings-test-builder';
import {
  aSession,
  FakeAuthService,
  FakeAuthSessionStore,
  NOW,
  VALID_CREDENTIALS,
} from '@test/builders/auth-test-builder';
import {
  aLeaderboardTable,
  FakeLeaderboardApi,
} from '@test/builders/leaderboard-test-builder';
import {
  aLevelData,
  FakeLevelCatalogApi,
  FakeLevelValidator,
  FakeSeedConfigApi,
} from '@test/builders/content-test-builder';
import { FakeDeviceLanguage } from '@test/builders/language-test-builder';
import { FakeAudioPlayer } from '@test/builders/audio-test-builder';
import {
  aTemporaryDatabaseFile,
  NodeSqliteDatabase,
} from '@test/builders/node-sqlite-database';
import {
  aLinesProgress,
  FakeProgressApi,
} from '@test/builders/progress-sync-test-builder';
import {
  FakeIdGenerator,
  FakeScoreApi,
} from '@test/builders/score-test-builder';

it('should_log_the_result_once_when_the_same_lines_game_finishes_twice', async () => {
  // Arrange
  const now = jest.spyOn(Date, 'now').mockReturnValue(42);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
    });
    const game = aLinesGameIn(app, 42);

    // Act
    for (let turn = 0; turn < 100; turn++) {
      const { board, tray } = game.view;
      const candidate = tray
        .flatMap((piece, slot) =>
          piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
        )
        .find(({ coord, slot }) => game.preview(slot, coord).valid);
      if (candidate === undefined) break;
      expect(game.place(candidate.slot, candidate.coord)).toBe(true);
    }
    const first = game.finishIfOver();
    const duplicate = game.finishIfOver();
    const result = await first;
    await duplicate;

    // Assert
    expect(result?.isRight()).toBe(true);
    const entries = info.mock.calls.filter(
      ([message]) => message === 'FinishGame executed',
    );
    expect(entries).toEqual([
      [
        'FinishGame executed',
        expect.objectContaining({
          input: { gameId: 'hexa-lines', reason: 'defeat' },
          output: { saveFailed: false },
        }),
      ],
    ]);
  } finally {
    info.mockRestore();
    now.mockRestore();
  }
});

it('should_finish_the_game_when_the_player_has_an_active_session', async () => {
  // Arrange
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const authSessions = new FakeAuthSessionStore(aSession());
  try {
    const app = aWiredApp({
      authSessions,
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
    });
    const game = aLinesGameIn(app, 7);

    // Act
    for (let turn = 0; turn < 100; turn++) {
      const { board, tray } = game.view;
      const candidate = tray
        .flatMap((piece, slot) =>
          piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
        )
        .find(({ coord, slot }) => game.preview(slot, coord).valid);
      if (candidate === undefined) break;
      game.place(candidate.slot, candidate.coord);
    }
    const result = await game.finishIfOver();

    // Assert
    expect(result?.isRight()).toBe(true);
  } finally {
    info.mockRestore();
  }
});

it('should_submit_pending_scores_when_a_session_starts', async () => {
  // Arrange: the account finishes a game while the server is unreachable.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const scoreApi = new FakeScoreApi(['retry-later', 'accepted']);
  try {
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
      auth: new FakeAuthService(),
      authSessions: new FakeAuthSessionStore(aSession()),
      scoreApi,
      ids: new FakeIdGenerator(),
    });
    const { services } = app;
    const game = aLinesGameIn(app, 7);
    for (let turn = 0; turn < 100; turn++) {
      const { board, tray } = game.view;
      const candidate = tray
        .flatMap((piece, slot) =>
          piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
        )
        .find(({ coord, slot }) => game.preview(slot, coord).valid);
      if (candidate === undefined) break;
      game.place(candidate.slot, candidate.coord);
    }
    await game.finishIfOver();
    await scoreApi.waitForCalls(1);

    // Act: logging in again publishes SessionStarted.
    await services.account.login(VALID_CREDENTIALS);
    await scoreApi.waitForCalls(2);

    // Assert: the same queued score was sent again, with the same sessionId.
    expect(scoreApi.calls.map(({ score }) => score.sessionId)).toEqual([
      'score-1',
      'score-1',
    ]);
  } finally {
    info.mockRestore();
  }
});

it('should_send_the_progress_when_an_account_finishes_a_game', async () => {
  // Arrange: the server answers each push and tells when the first arrives.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const progressApi = new FakeProgressApi();
  const firstPush = new Promise<void>((resolve) => {
    progressApi.pushAnswer = (progress) => {
      resolve();
      return { status: 'merged', progress };
    };
  });
  try {
    const app = aWiredApp({
      authSessions: new FakeAuthSessionStore(aSession()),
      database: new NodeSqliteDatabase(),
      progressApi,
      scoreApi: new FakeScoreApi(['accepted']),
      ids: new FakeIdGenerator(),
    });
    const game = aLinesGameIn(app, 7);

    // Act
    for (let turn = 0; turn < 100; turn++) {
      const { board, tray } = game.view;
      const candidate = tray
        .flatMap((piece, slot) =>
          piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
        )
        .find(({ coord, slot }) => game.preview(slot, coord).valid);
      if (candidate === undefined) break;
      game.place(candidate.slot, candidate.coord);
    }
    await game.finishIfOver();
    await firstPush;

    // Assert
    expect(progressApi.pushed.map((each) => each.gameId)).toEqual([
      'hexa-lines',
    ]);
  } finally {
    info.mockRestore();
  }
});

it('should_send_progress_queued_in_an_earlier_launch_when_the_app_opens', async () => {
  // Arrange: the database already holds Lines progress waiting to be sent.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  const schema = new SqliteSchema(database);
  await new SqliteProgressRepository(schema).save(aLinesProgress());
  await new SqlitePendingProgressSyncStore(schema).add({
    userId: aSession().userId,
    gameId: 'hexa-lines',
  });
  const progressApi = new FakeProgressApi();
  const firstPush = new Promise<void>((resolve) => {
    progressApi.pushAnswer = (progress) => {
      resolve();
      return { status: 'merged', progress };
    };
  });
  try {
    const services = createAppServices({
      authSessions: new FakeAuthSessionStore(aSession()),
      database,
      progressApi,
    });

    // Act
    services.onAppOpen();
    await firstPush;

    // Assert
    expect(progressApi.pushed).toEqual([aLinesProgress()]);
  } finally {
    info.mockRestore();
  }
});

it('should_list_the_sort_demo_level_when_sort_levels_are_loaded', async () => {
  // Arrange
  const services = createAppServices({ database: new NodeSqliteDatabase() });

  // Act
  const result = await services.loadLevels?.execute({ gameId: 'hexa-sort' });

  // Assert: the Hexa Sort level list is no longer empty, and its first
  // level can be played.
  const levels = result?.fold(
    () => [],
    (selection) => selection.levels,
  );
  expect(levels).toEqual([
    expect.objectContaining({ id: 'sort-demo', order: 1, locked: false }),
  ]);
});

it('should_fetch_again_when_another_account_logs_in_within_the_cache_interval', async () => {
  // Arrange
  const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const sessionA = aSession({
    userId: 'user-a',
    username: 'alice',
    accessToken: 'tok-a',
  });
  const sessionB = aSession({
    userId: 'user-b',
    username: 'bob',
    accessToken: 'tok-b',
  });
  const leaderboardApi = new FakeLeaderboardApi([
    { status: 'ok', table: aLeaderboardTable({ me: { rank: 3, score: 500 } }) },
    { status: 'ok', table: aLeaderboardTable({ me: { rank: 9, score: 100 } }) },
  ]);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
      auth: new FakeAuthService({ status: 'authenticated', session: sessionB }),
      authSessions: new FakeAuthSessionStore(sessionA),
      leaderboardApi,
    });

    // Act
    const first = await services.leaderboard.load({
      gameId: 'hexa-lines',
      levelId: null,
    });
    await services.account.login(VALID_CREDENTIALS);
    const second = await services.leaderboard.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(leaderboardApi.calls).toHaveLength(2);
    expect(leaderboardApi.calls[0]?.accessToken).toBe('tok-a');
    expect(leaderboardApi.calls[1]?.accessToken).toBe('tok-b');
    expect(first.kind === 'table' && first.meLabel).toBe(
      'Your position: #3 · 500',
    );
    expect(second.kind === 'table' && second.meLabel).toBe(
      'Your position: #9 · 100',
    );
  } finally {
    info.mockRestore();
    now.mockRestore();
  }
});

it('should_require_an_account_instead_of_serving_the_cached_table_when_the_player_logs_out', async () => {
  // Arrange
  const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const leaderboardApi = new FakeLeaderboardApi();
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
      authSessions: new FakeAuthSessionStore(aSession()),
      leaderboardApi,
    });

    // Act
    await services.leaderboard.load({ gameId: 'hexa-lines', levelId: null });
    await services.account.logout();
    const afterLogout = await services.leaderboard.load({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(leaderboardApi.calls).toHaveLength(1);
    expect(afterLogout.kind).toBe('account-required');
  } finally {
    info.mockRestore();
    now.mockRestore();
  }
});

it('should_send_the_queued_progress_and_erase_it_from_the_phone_when_the_player_logs_out', async () => {
  // Arrange: progress saved and queued on the phone's database.
  const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  const schema = new SqliteSchema(database);
  const saved = new SqliteProgressRepository(schema);
  await saved.save(aLinesProgress());
  await new SqlitePendingProgressSyncStore(schema).add({
    userId: aSession().userId,
    gameId: 'hexa-lines',
  });
  const progressApi = new FakeProgressApi();
  try {
    const services = createAppServices({
      authSessions: new FakeAuthSessionStore(aSession()),
      database,
      progressApi,
    });

    // Act
    const feedback = await services.account.logout();

    // Assert
    expect(progressApi.pushed).toEqual([aLinesProgress()]);
    expect(feedback.status === 'done' && feedback.account.status).toBe('guest');
    expect(await saved.findByGame('hexa-lines')).toBeNull();
  } finally {
    info.mockRestore();
    now.mockRestore();
  }
});

it('should_ask_to_confirm_without_retrying_when_the_player_logs_out_offline', async () => {
  // Arrange: progress queued and a server that cannot be reached.
  const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  const schema = new SqliteSchema(database);
  await new SqliteProgressRepository(schema).save(aLinesProgress());
  await new SqlitePendingProgressSyncStore(schema).add({
    userId: aSession().userId,
    gameId: 'hexa-lines',
  });
  const progressApi = new FakeProgressApi();
  progressApi.pushAnswer = () => ({ status: 'retry-later' });
  const waits: number[] = [];
  try {
    const services = createAppServices({
      authSessions: new FakeAuthSessionStore(aSession()),
      database,
      progressApi,
      delay: {
        wait: (ms) => {
          waits.push(ms);
          return Promise.resolve();
        },
      },
    });

    // Act
    const feedback = await services.account.logout();

    // Assert: one attempt, no growing waits before asking.
    expect(feedback.status).toBe('confirm');
    expect(progressApi.pushed).toHaveLength(1);
    expect(waits).toEqual([]);
  } finally {
    info.mockRestore();
    now.mockRestore();
  }
});

it('should_list_a_level_downloaded_when_the_app_opens', async () => {
  // Arrange
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const levelApi = new FakeLevelCatalogApi([aLevelData(2)]);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      levelApi,
      seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
      levelValidators: new Map([['hexa-sort', new FakeLevelValidator()]]),
    });
    const refreshed = new Promise<void>((resolve) => {
      services.onContentRefreshed(resolve);
    });

    // Act
    services.onAppOpen();
    await refreshed;
    const result = await services.loadLevels?.execute({ gameId: 'hexa-sort' });

    // Assert
    expect(levelApi.requests).toContainEqual({ gameId: 'hexa-sort', after: 0 });
    expect(
      result?.fold(
        () => [],
        (selection) => selection.levels.map((level) => level.id),
      ),
    ).toEqual(['sort-demo', 'sort-2']);
  } finally {
    info.mockRestore();
  }
});

it('should_store_a_valid_fit_level_and_list_it_in_place_of_the_demo_when_the_app_opens', async () => {
  // Arrange: the server's first Hexa Fit level, a one-cell figure.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const levelApi = new FakeLevelCatalogApi([
    aLevelData(1, {
      id: '0b7c2a4e-6f1d-4c3a-9e2b-1a2b3c4d5e6f',
      gameId: 'hexa-fit',
      spec: {
        figure: [{ q: 0, r: 0 }],
        pieces: ['p1-01'],
        starThresholds: { twoStars: 600, threeStars: 850 },
      },
    }),
  ]);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      levelApi,
      seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
    });
    const refreshed = new Promise<void>((resolve) => {
      services.onContentRefreshed(resolve);
    });

    // Act
    services.onAppOpen();
    await refreshed;
    const result = await services.loadLevels?.execute({ gameId: 'hexa-fit' });

    // Assert
    expect(
      result?.fold(
        () => [],
        (selection) => selection.levels.map((level) => level.id),
      ),
    ).toEqual(['0b7c2a4e-6f1d-4c3a-9e2b-1a2b3c4d5e6f']);
  } finally {
    info.mockRestore();
  }
});

it('should_start_in_the_phones_language_and_switch_the_menu_when_the_player_picks_another', async () => {
  // Arrange: a Spanish phone that never chose a language.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      deviceLanguage: new FakeDeviceLanguage(['es-VE']),
    });
    await services.loadLanguage();
    const spanish = await services.mainMenu.load();
    const redrawn: string[] = [];
    services.texts.subscribe((language) => redrawn.push(language));

    // Act
    await services.settings.changeLanguage('en');
    const english = await services.mainMenu.load();

    // Assert
    expect(spanish.variants[0]?.progressLabel).toBe('Récord: 0');
    expect(english.variants[0]?.progressLabel).toBe('Best: 0');
    expect(services.texts.language).toBe('en');
    expect(redrawn).toEqual(['en']);
  } finally {
    info.mockRestore();
  }
});

it('should_load_persisted_audio_settings_and_apply_them_when_the_app_opens', async () => {
  // Arrange: the player previously muted music in an earlier launch.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const file = aTemporaryDatabaseFile();
  try {
    const firstDb = new NodeSqliteDatabase(file.path);
    const firstServices = createAppServices({
      database: firstDb,
      audioPlayer: new FakeAudioPlayer(),
    });
    await firstServices.loadAudioSettings();
    const toggleError = await firstServices.settings.toggleMusic();
    firstDb.close();

    // Act: a new app launch loads from the same SQLite database file.
    const secondDb = new NodeSqliteDatabase(file.path);
    const secondAudio = new FakeAudioPlayer();
    const secondServices = createAppServices({
      database: secondDb,
      audioPlayer: secondAudio,
    });
    await secondServices.loadAudioSettings();
    secondDb.close();

    // Assert
    expect(toggleError).toBeNull();
    expect(secondServices.settings.audioSettings).toEqual({
      soundEffectsEnabled: true,
      musicEnabled: false,
    });
    expect(secondAudio.applied).toEqual([
      { soundEffectsEnabled: true, musicEnabled: false },
    ]);
  } finally {
    file.cleanUp();
    info.mockRestore();
  }
});

it('should_play_move_and_outcome_effects_when_a_lines_game_plays_and_finishes', async () => {
  // Arrange
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const audioPlayer = new FakeAudioPlayer();
  try {
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
      audioPlayer,
    });
    await app.services.loadAudioSettings();
    const game = aLinesGameIn(app, 7);

    // Act
    for (let turn = 0; turn < 100; turn++) {
      const { board, tray } = game.view;
      const candidate = tray
        .flatMap((piece, slot) =>
          piece === null ? [] : board.map(({ coord }) => ({ coord, slot })),
        )
        .find(({ coord, slot }) => game.preview(slot, coord).valid);
      if (candidate === undefined) break;
      game.place(candidate.slot, candidate.coord);
    }
    await game.finishIfOver();

    // Assert
    expect(audioPlayer.playedEffects).toContain('move');
    expect(
      audioPlayer.playedEffects[audioPlayer.playedEffects.length - 1],
    ).toBe('defeat');
  } finally {
    info.mockRestore();
  }
});

it('should_give_every_registered_variant_a_game_screen_and_a_menu_entry', () => {
  // Arrange
  const menuGameIds = MENU_VARIANTS.map(({ gameId }) => gameId);

  // Act
  const { services, registrations } = aWiredApp({
    database: new NodeSqliteDatabase(),
  });

  // Assert: a variant registered without its screen or its menu entry, or a
  // menu entry without a registered variant, fails here (#241).
  const registeredGameIds = registrations.map(({ factory }) => factory.gameId);
  expect(registeredGameIds).not.toHaveLength(0);
  for (const gameId of registeredGameIds) {
    expect(services.gameScreens.screenFor(gameId)).toBeDefined();
    expect(menuGameIds).toContain(gameId);
  }
  for (const gameId of menuGameIds) {
    expect(registeredGameIds).toContain(gameId);
  }
});

it('should_list_the_bundled_and_the_downloaded_levels_of_a_newly_registered_variant', async () => {
  // Arrange: a fifth, level-based variant brings its bundled level and its
  // validator in its registration; the server publishes one more level.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const questLevel = (order: number) =>
    aLevelData(order, { id: `quest-${order}`, gameId: 'hexa-quest' });
  const levelApi = new FakeLevelCatalogApi([questLevel(2)]);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      levelApi,
      seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
      variants: () => [
        aLevelBasedVariant('hexa-quest', {
          bundledLevels: [LevelBuilder.fromData(questLevel(1))],
          levelValidator: new FakeLevelValidator(),
        }),
      ],
    });
    const refreshed = new Promise<void>((resolve) => {
      services.onContentRefreshed(resolve);
    });

    // Act
    services.onAppOpen();
    await refreshed;
    const result = await services.loadLevels?.execute({ gameId: 'hexa-quest' });

    // Assert
    expect(
      result?.fold(
        () => [],
        (selection) => selection.levels.map((level) => level.id),
      ),
    ).toEqual(['quest-1', 'quest-2']);
  } finally {
    info.mockRestore();
  }
});

it('should_reject_the_downloaded_levels_of_a_variant_registered_without_a_validator', async () => {
  // Arrange
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const warn = jest.spyOn(console, 'warn');
  const stopped = new Promise<unknown>((resolve) => {
    warn.mockImplementation((_message, details) => resolve(details));
  });
  const levelApi = new FakeLevelCatalogApi([
    aLevelData(1, { id: 'quest-1', gameId: 'hexa-quest' }),
  ]);
  try {
    const services = createAppServices({
      database: new NodeSqliteDatabase(),
      levelApi,
      seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
      variants: () => [aLevelBasedVariant('hexa-quest')],
    });

    // Act
    services.onAppOpen();
    const details = await stopped;
    const result = await services.loadLevels?.execute({ gameId: 'hexa-quest' });

    // Assert: never stored unchecked (D-16, CU-15 A2).
    expect(details).toEqual(
      expect.objectContaining({ reason: 'no validator for hexa-quest' }),
    );
    expect(
      result?.fold(
        () => null,
        (selection) => selection.levels,
      ),
    ).toEqual([]);
  } finally {
    info.mockRestore();
    warn.mockRestore();
  }
});

it('should_give_a_game_the_fixed_seed_of_its_level_when_the_variant_has_a_seed_per_level', async () => {
  // Arrange
  const { gameId } = A_VARIANT_WITH_A_SEED_PER_LEVEL;
  const seedConfigs = new FakeSeedConfigRepository()
    .with(gameId, { mode: 'fixed', value: 11 }, 'level-01')
    .with(gameId, { mode: 'fixed', value: 22 }, 'level-02');
  const { wiring } = aWiredApp({
    database: new NodeSqliteDatabase(),
    seedConfigs,
  });

  // Act
  const seed = await wiring.loadFixedSeed(
    A_VARIANT_WITH_A_SEED_PER_LEVEL,
    'level-02',
  );

  // Assert
  expect(seed).toBe(22);
});

it('should_start_a_hexa_sort_level_with_the_seed_the_admin_fixed_for_it', async () => {
  // Arrange: the downloaded configuration fixes a seed for the demo level.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      seedConfigs: new FakeSeedConfigRepository().with(
        SORT_DEMO_FACTORY.gameId,
        { mode: 'fixed', value: 4242 },
        SORT_DEMO_ID,
      ),
    });

    // Act: what the Sort screen does before starting the level.
    const seed = await app.wiring.loadFixedSeed(
      SORT_DEMO_FACTORY,
      SORT_DEMO_ID,
    );
    const game = aSortGameIn(app, SORT_DEMO_ID, seed);

    // Assert: the session plays that seed (RN-05, D-15).
    expect(game.view.seed).toBe(4242);
  } finally {
    info.mockRestore();
  }
});

it('should_save_a_new_record_without_a_result_when_a_lines_game_is_quit_from_pause', async () => {
  // Arrange: a few pieces placed, then the pause menu.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  try {
    const app = aWiredApp({ database, progressApi: new FakeProgressApi() });
    const game = aLinesGameIn(app, 7);
    for (const slot of [0, 1]) {
      const anchor = game.view.board.find(
        ({ coord }) => game.preview(slot, coord).valid,
      )?.coord;
      if (anchor !== undefined) game.place(slot, anchor);
    }
    const score = game.view.score;
    game.controls.pause();

    // Act
    const quit = await game.controls.quit();

    // Assert (CU-06 A5 → CU-07): saved as the record, no end-of-game result.
    const saved = await new SqliteProgressRepository(
      new SqliteSchema(database),
    ).findByGame('hexa-lines');
    expect(score).toBeGreaterThan(0);
    expect(quit?.isRight()).toBe(true);
    expect(saved?.highScore).toBe(score);
    expect(game.finishIfOver()).toBeNull();
  } finally {
    info.mockRestore();
  }
});

it('should_save_a_new_record_without_a_result_when_a_merge_game_is_quit_from_pause', async () => {
  // Arrange: slide round the six directions until a merge scores.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  try {
    const app = aWiredApp({ database, progressApi: new FakeProgressApi() });
    const game = aMergeGameIn(app, 7);
    const directions = Object.values(HexDirection);
    for (let turn = 0; game.view.score === 0 && turn < 60; turn += 1) {
      const direction = directions[turn % directions.length];
      if (direction !== undefined) game.slide(direction);
    }
    const score = game.view.score;
    game.controls.pause();

    // Act
    const quit = await game.controls.quit();

    // Assert (CU-06 A5 → CU-07): saved as the record, no end-of-game result.
    const saved = await new SqliteProgressRepository(
      new SqliteSchema(database),
    ).findByGame('hexa-merge');
    expect(score).toBeGreaterThan(0);
    expect(quit?.isRight()).toBe(true);
    expect(saved?.highScore).toBe(score);
    expect(game.finishIfOver()).toBeNull();
  } finally {
    info.mockRestore();
  }
});

it('should_keep_the_progress_when_a_sort_level_is_quit_from_pause', async () => {
  // Arrange
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  try {
    const app = aWiredApp({ database, progressApi: new FakeProgressApi() });
    const progress = new SqliteProgressRepository(new SqliteSchema(database));
    const before = await progress.findByGame('hexa-sort');
    const game = aSortGameIn(app, SORT_DEMO_ID, 7);
    game.controls.pause();

    // Act
    const quit = await game.controls.quit();

    // Assert (CU-07 A1): quitting a level neither completes nor unlocks one.
    expect(quit?.isRight()).toBe(true);
    expect(await progress.findByGame('hexa-sort')).toEqual(before);
  } finally {
    info.mockRestore();
  }
});

it('should_pause_the_game_on_screen_when_the_app_goes_to_the_background', () => {
  // Arrange
  const appActivity = new FakeAppActivity();
  const app = aWiredApp({ database: new NodeSqliteDatabase(), appActivity });
  const game = aLinesGameIn(app, 7);
  app.services.watchBackground(game.controls);

  // Act
  appActivity.goTo('background');
  appActivity.goTo('foreground');

  // Assert (RN-07, CU-06 A3)
  expect(game.controls.isPaused).toBe(true);
});

it('should_replay_the_same_states_on_every_run_when_a_registered_variant_has_a_demo', () => {
  // Arrange: whatever variants the app registers with a demo (#118).
  const app = aWiredApp({ database: new NodeSqliteDatabase() });
  const demos = app.registrations.flatMap(({ demo }) =>
    demo === undefined ? [] : [demo],
  );

  // Act: two players, and a second lap of the first one after its loop.
  const runs = demos.map((demo) => {
    const player = demo();
    const first = playThrough(player);
    const loop = player.step();
    return {
      first,
      loop,
      again: playThrough(player),
      other: playThrough(demo()),
    };
  });

  // Assert (RN-05): each demo plays every move it lists, the same each time.
  expect(demos.length).toBeGreaterThan(0);
  for (const { first, loop, again, other } of runs) {
    expect(first.steps.every((step) => step === 'played')).toBe(true);
    expect(loop).toBe('restarted');
    expect(again.frames).toEqual(first.frames);
    expect(other.frames).toEqual(first.frames);
  }
});

it('should_offer_a_demo_only_when_the_variant_registers_one', () => {
  // Arrange
  const app = aWiredApp({ database: new NodeSqliteDatabase() });

  // Act
  const offered = app.registrations.map(({ factory, demo }) => ({
    registered: demo !== undefined,
    offered: app.services.menuDemos.demoFor(factory.gameId) !== undefined,
  }));

  // Assert: the menu shows exactly the registered demos.
  for (const { registered, offered: isOffered } of offered) {
    expect(isOffered).toBe(registered);
  }
});

it('should_keep_the_placeholder_when_a_variant_is_registered_without_a_demo', () => {
  // Arrange
  const services = createAppServices({
    database: new NodeSqliteDatabase(),
    variants: () => [aLevelBasedVariant('hexa-quest')],
  });

  // Act
  const demo = services.menuDemos.demoFor('hexa-quest');

  // Assert
  expect(demo).toBeUndefined();
});
