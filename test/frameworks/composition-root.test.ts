import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { createAppServices } from '@frameworks/composition-root';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import { LevelBuilder } from '@domain/content/level-builder';
import { HexCoord } from '@domain/engine/hex/hex-coord';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_FACTORY, SORT_LEVELS } from '@frameworks/sort-levels';
import {
  A_FIT_SPEC,
  A_SECOND_FIT_SPEC,
  A_THIRD_FIT_SPEC,
  aFitLevel,
} from '@test/builders/fit-variant-factory-test-builder';
import { A_SORT_SPEC } from '@test/builders/sort-variant-factory-test-builder';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import { FakeAppActivity } from '@test/builders/game-session-test-builder';
import { playThrough } from '@test/builders/demo-test-builder';
import {
  aFitGameIn,
  aLevelBasedVariant,
  aLinesGameIn,
  aMergeGameIn,
  aSortGameIn,
  aWiredApp,
  aWiredAppWithFitLevels,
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
import { RecordingLogger } from '@test/builders/fakes/recording-logger';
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

it('should_list_the_ten_bundled_sort_levels_when_sort_levels_are_loaded', async () => {
  // Arrange
  const services = createAppServices({ database: new NodeSqliteDatabase() });

  // Act
  const result = await services.loadLevels?.execute({ gameId: 'hexa-sort' });

  // Assert: the published levels with the server's ids, in order; only the
  // first one is unlocked on a new phone (RN-25).
  const levels = result?.fold(
    () => [],
    (selection) => selection.levels,
  );
  expect(
    levels?.map(({ id, order, locked }) => ({ id, order, locked })),
  ).toEqual(
    SORT_LEVELS.map(({ id, order }) => ({ id, order, locked: order > 1 })),
  );
});

it('should_list_the_fifteen_bundled_fit_levels_when_fit_levels_are_loaded', async () => {
  // Arrange
  const services = createAppServices({ database: new NodeSqliteDatabase() });

  // Act
  const result = await services.loadLevels?.execute({ gameId: 'hexa-fit' });

  // Assert: the 15 published Fit levels with the server's ids; only order 1
  // starts unlocked on a new phone (RN-19, #84).
  const levels = result?.fold(
    () => [],
    (selection) => selection.levels,
  );
  expect(levels).toHaveLength(15);
  expect(
    levels?.map(({ id, order, locked }) => ({ id, order, locked })),
  ).toEqual(
    FIT_LEVELS.map(({ id, order }) => ({ id, order, locked: order > 1 })),
  );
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

/** The app after a content refresh that downloaded `published` Sort levels. */
async function anAppAfterDownloading(published: readonly unknown[]) {
  const app = aWiredApp({
    database: new NodeSqliteDatabase(),
    levelApi: new FakeLevelCatalogApi(published),
    seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
  });
  const refreshed = new Promise<void>((resolve) => {
    app.services.onContentRefreshed(resolve);
  });
  app.services.onAppOpen();
  await refreshed;
  return app;
}

it('should_start_a_downloaded_sort_level_when_it_is_not_bundled', async () => {
  // Arrange: level 11 was published from the panel after the app shipped.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    const app = await anAppAfterDownloading([
      aLevelData(11, { id: 'sort-11', spec: A_SORT_SPEC }),
    ]);

    // Act: what the Sort screen does to start it.
    const level = await app.wiring.loadLevel('hexa-sort', 'sort-11');
    if (level === undefined) throw new Error('Level 11 was not found');
    const game = aSortGameIn(app, level, 7);

    // Assert: its own goals (4), from the downloaded spec.
    expect(game.view.goalTarget).toBe(A_SORT_SPEC.goals);
  } finally {
    info.mockRestore();
  }
});

it('should_reject_a_downloaded_sort_level_when_its_spec_is_invalid', async () => {
  // Arrange: a valid level 11, then a level 12 with no goals, which the Sort
  // validator refuses.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    const app = await anAppAfterDownloading([
      aLevelData(11, { id: 'sort-11', spec: A_SORT_SPEC }),
      aLevelData(12, { id: 'sort-12', spec: { ...A_SORT_SPEC, goals: 0 } }),
    ]);

    // Act
    const valid = await app.wiring.loadLevel('hexa-sort', 'sort-11');
    const invalid = await app.wiring.loadLevel('hexa-sort', 'sort-12');

    // Assert: level 12 is neither stored nor offered to the screen.
    expect(valid?.id).toBe('sort-11');
    expect(invalid).toBeUndefined();
  } finally {
    info.mockRestore();
    warn.mockRestore();
  }
});

it('should_report_no_level_when_the_level_lookup_fails', async () => {
  // Arrange: the bundled level source fails (a broken file, a bug).
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const error = jest
    .spyOn(console, 'error')
    .mockImplementation(() => undefined);
  try {
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      levels: { findByGame: () => Promise.reject(new Error('unreadable')) },
    });

    // Act
    const level = await app.wiring.loadLevel('hexa-sort', 'sort-01');

    // Assert: the exception aspect turns the failure into "no level", so the
    // screen says the level is unavailable instead of crashing.
    expect(level).toBeUndefined();
  } finally {
    info.mockRestore();
    error.mockRestore();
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
    ).toEqual(
      SORT_LEVELS.map((level) => (level.order === 2 ? 'sort-2' : level.id)),
    );
  } finally {
    info.mockRestore();
  }
});

it('should_store_a_valid_fit_level_and_replace_its_order_when_the_app_opens', async () => {
  // Arrange: a server Hexa Fit level at order 1 replaces the bundled one cleanly.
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
    ).toEqual(
      FIT_LEVELS.map((level) =>
        level.order === 1 ? '0b7c2a4e-6f1d-4c3a-9e2b-1a2b3c4d5e6f' : level.id,
      ),
    );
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
  // Arrange: the downloaded configuration fixes a seed for the first level.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const [first] = SORT_LEVELS;
  try {
    if (first === undefined) throw new Error('No bundled Sort level');
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      seedConfigs: new FakeSeedConfigRepository().with(
        SORT_FACTORY.gameId,
        { mode: 'fixed', value: 4242 },
        first.id,
      ),
    });

    // Act: what the Sort screen does before starting the level.
    const level = await app.wiring.loadLevel(SORT_FACTORY.gameId, first.id);
    const seed = await app.wiring.loadFixedSeed(SORT_FACTORY, first.id);
    if (level === undefined) throw new Error('The first level was not found');
    const game = aSortGameIn(app, level, seed);

    // Assert: the session plays that seed (RN-05, D-15) and the level's
    // goals (3 in level 1), not the menu demo's.
    expect(game.view.seed).toBe(4242);
    expect(game.view.goalTarget).toBe(3);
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
    const [first] = SORT_LEVELS;
    if (first === undefined) throw new Error('No bundled Sort level');
    const game = aSortGameIn(app, first, 7);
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

it('should_unlock_fit_levels_sequentially_and_persist_stars_across_user_journey', async () => {
  // Arrange: three ordered Hexa Fit levels backed by a fresh SQLite DB.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  const level1 = aFitLevel(1, A_FIT_SPEC);
  const level2 = aFitLevel(2, A_SECOND_FIT_SPEC);
  const level3 = aFitLevel(3, A_THIRD_FIT_SPEC);
  try {
    const { app, fitFactory } = aWiredAppWithFitLevels(
      { database, progressApi: new FakeProgressApi() },
      [level1, level2, level3],
    );

    // Act 1: initial level selection keeps only level 1 unlocked (RN-19).
    const initialSelection = await app.services.loadLevels?.execute({
      gameId: 'hexa-fit',
    });
    const loaded1 = await app.wiring.loadLevel('hexa-fit', level1.id);
    if (loaded1 === undefined) throw new Error('Level 1 was not loaded');
    const game1 = aFitGameIn(app, loaded1, fitFactory);

    // Play level 1 like a user: preview, rotate, place, remove, undo, redo, finish.
    expect(game1.preview(0, HexCoord.ORIGIN).valid).toBe(true);
    expect(game1.rotate(0)).toBeNull();
    expect(game1.preview(0, HexCoord.ORIGIN).valid).toBe(false);
    for (let step = 0; step < 5; step += 1) {
      expect(game1.rotate(0)).toBeNull();
    }
    expect(game1.preview(0, HexCoord.ORIGIN).valid).toBe(true);
    expect(game1.place(0, HexCoord.ORIGIN)).toBeNull();
    expect(game1.remove(0)).toBeNull();
    expect(game1.view.placed).toHaveLength(0);
    game1.undo();
    expect(game1.view.placed).toHaveLength(1);
    game1.undo();
    expect(game1.view.placed).toHaveLength(0);
    game1.redo();
    expect(game1.view.placed).toHaveLength(1);
    expect(game1.place(1, new HexCoord(1, 0))).toBeNull();
    const finish1 = await game1.finishIfOver();

    // Act 2: level selection now unlocks level 2 while level 3 stays locked.
    const midSelection = await app.services.loadLevels?.execute({
      gameId: 'hexa-fit',
    });
    const loaded2 = await app.wiring.loadLevel('hexa-fit', level2.id);
    if (loaded2 === undefined) throw new Error('Level 2 was not loaded');
    const game2 = aFitGameIn(app, loaded2, fitFactory);
    expect(game2.place(0, HexCoord.ORIGIN)).toBeNull();
    expect(game2.place(1, new HexCoord(1, 0))).toBeNull();
    const finish2 = await game2.finishIfOver();
    const finalSelection = await app.services.loadLevels?.execute({
      gameId: 'hexa-fit',
    });

    // Assert
    const summarize = (
      result:
        | Awaited<
            ReturnType<NonNullable<typeof app.services.loadLevels>['execute']>
          >
        | undefined,
    ) =>
      result?.fold(
        () => [],
        (selection) =>
          selection.levels.map(({ id, locked, completed }) => ({
            id,
            locked,
            completed,
          })),
      );
    expect(summarize(initialSelection)).toEqual([
      { id: 'fit-01', locked: false, completed: false },
      { id: 'fit-02', locked: true, completed: false },
      { id: 'fit-03', locked: true, completed: false },
    ]);
    expect(finish1?.isRight()).toBe(true);
    expect(
      finish1?.fold(
        () => null,
        (output) => output.unlockedLevelId,
      ),
    ).toBe('fit-02');
    expect(summarize(midSelection)).toEqual([
      { id: 'fit-01', locked: false, completed: true },
      { id: 'fit-02', locked: false, completed: false },
      { id: 'fit-03', locked: true, completed: false },
    ]);
    expect(
      finish2?.fold(
        () => null,
        (output) => output.unlockedLevelId,
      ),
    ).toBe('fit-03');
    expect(summarize(finalSelection)).toEqual([
      { id: 'fit-01', locked: false, completed: true },
      { id: 'fit-02', locked: false, completed: true },
      { id: 'fit-03', locked: false, completed: false },
    ]);
  } finally {
    info.mockRestore();
  }
});

it('should_load_and_reward_downloaded_fit_level_while_rejecting_invalid_downloads', async () => {
  // Arrange: server returns one valid level 2 and one disconnected invalid level 3.
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const database = new NodeSqliteDatabase();
  const downloadedValid = {
    id: 'fit-server-02',
    gameId: 'hexa-fit' as const,
    order: 2,
    schemaVersion: 1,
    publishedAt: '2026-12-04T00:00:00Z',
    spec: {
      ...A_SECOND_FIT_SPEC,
      starThresholds: { twoStars: 300, threeStars: 990 },
    },
  };
  const downloadedInvalid = {
    id: 'fit-server-bad',
    gameId: 'hexa-fit' as const,
    order: 3,
    schemaVersion: 1,
    publishedAt: '2026-12-04T00:00:00Z',
    spec: {
      figure: [
        { q: 0, r: 0 },
        { q: 3, r: 0 },
      ],
      pieces: ['p1-01', 'p1-01'],
      starThresholds: { twoStars: 500, threeStars: 800 },
    },
  };
  const levelApi = new FakeLevelCatalogApi([
    downloadedValid,
    downloadedInvalid,
  ]);
  try {
    const { app, fitFactory } = aWiredAppWithFitLevels(
      {
        database,
        levelApi,
        seedConfigApi: new FakeSeedConfigApi({ status: 'unavailable' }),
        progressApi: new FakeProgressApi(),
      },
      FIT_LEVELS,
    );
    const refreshed = new Promise<void>((resolve) => {
      app.services.onContentRefreshed(resolve);
    });

    // Act: refresh downloads, reject broken level, load and beat downloaded level 2.
    app.services.onAppOpen();
    await refreshed;
    const missing = await app.wiring.loadLevel('hexa-fit', 'non-existent-fit');
    const loadedDownloaded = await app.wiring.loadLevel(
      'hexa-fit',
      downloadedValid.id,
    );
    if (loadedDownloaded === undefined) {
      throw new Error('Downloaded Fit level was not loaded');
    }
    const game = aFitGameIn(app, loadedDownloaded, fitFactory);
    expect(game.view.board).toHaveLength(4);
    expect(game.place(0, HexCoord.ORIGIN)).toBeNull();
    expect(game.place(1, new HexCoord(1, 0))).toBeNull();
    const finish = await game.finishIfOver();
    const selection = await app.services.loadLevels?.execute({
      gameId: 'hexa-fit',
    });

    // Assert
    expect(missing).toBeUndefined();
    expect(
      selection?.fold(
        () => [],
        (data) => data.levels.map(({ id }) => id),
      ),
    ).toEqual(
      FIT_LEVELS.map((level) =>
        level.order === 2 ? downloadedValid.id : level.id,
      ),
    );
    expect(finish?.isRight()).toBe(true);
    expect(
      finish?.fold(
        () => 0,
        (output) => output.stars ?? 0,
      ),
    ).toBeGreaterThanOrEqual(2);
  } finally {
    warn.mockRestore();
    info.mockRestore();
  }
});

it('should_keep_the_game_playable_and_log_the_event_type_when_a_wired_game_listener_throws', () => {
  // Arrange: a wired app whose audio listener throws on MoveApplied.
  const logger = new RecordingLogger();
  const app = aWiredApp({
    database: new NodeSqliteDatabase(),
    logger,
    audioPlayer: new FakeAudioPlayer({ failOnPlayEffect: true }),
  });
  const lines = aLinesGameIn(app, 42);
  const firstMove = lines.view.tray
    .flatMap((piece, slot) =>
      piece === null
        ? []
        : lines.view.board.map(({ coord }) => ({ coord, slot })),
    )
    .find(({ coord, slot }) => lines.preview(slot, coord).valid);
  if (firstMove === undefined) throw new Error('Expected a valid first move');

  // Act: play a move whose listener throws, then play a second move.
  const firstApplied = lines.place(firstMove.slot, firstMove.coord);
  const secondMove = lines.view.tray
    .flatMap((piece, slot) =>
      piece === null
        ? []
        : lines.view.board.map(({ coord }) => ({ coord, slot })),
    )
    .find(({ coord, slot }) => lines.preview(slot, coord).valid);
  if (secondMove === undefined) {
    throw new Error('Expected a valid second move');
  }
  const secondApplied = lines.place(secondMove.slot, secondMove.coord);

  // Also verify Sort stays playable after resolutionDone when a listener throws.
  const firstSortLevel = SORT_LEVELS[0];
  if (firstSortLevel === undefined) {
    throw new Error('Expected a bundled Sort level');
  }
  const sort = aSortGameIn(app, firstSortLevel, 7);
  const freeCell = sort.view.board.find((cell) => cell.chips === null);
  if (freeCell === undefined) throw new Error('Expected an empty Sort cell');
  const sortFirst = sort.place(freeCell.coord);
  sort.resolutionDone();
  const nextFreeCell = sort.view.board.find(
    (cell) => cell.chips === null && !cell.coord.equals(freeCell.coord),
  );
  if (nextFreeCell === undefined) {
    throw new Error('Expected a second empty Sort cell');
  }
  const sortSecond = sort.place(nextFreeCell.coord);

  // Also verify Fit stays playable after a move whose audio listener throws.
  const firstFitLevel = FIT_LEVELS[0];
  if (firstFitLevel === undefined) {
    throw new Error('Expected a bundled Fit level');
  }
  const fit = aFitGameIn(app, firstFitLevel);
  const firstFitPlacement = fit.view.tray
    .flatMap((piece) =>
      fit.view.board.map(({ coord }) => ({ pieceId: piece.id, coord })),
    )
    .find(({ pieceId, coord }) => fit.preview(pieceId, coord).valid);
  if (firstFitPlacement === undefined) {
    throw new Error('Expected a valid Fit placement');
  }
  const fitFirst = fit.place(
    firstFitPlacement.pieceId,
    firstFitPlacement.coord,
  );
  const fitSecond = fit.remove(firstFitPlacement.pieceId);

  // Assert: moves apply, sessions return to playing, and errors log the event type.
  expect(firstApplied).toBe(true);
  expect(secondApplied).toBe(true);
  expect(lines.view.board.some((cell) => cell.occupied)).toBe(true);
  expect(sortFirst.kind).toBe('placed');
  expect(sortSecond.kind).toBe('placed');
  expect(fitFirst).toBeNull();
  expect(fitSecond).toBeNull();
  expect(logger.entries()).toEqual(
    expect.arrayContaining([
      {
        level: 'error',
        message: 'Game listener failed',
        context: {
          type: 'MoveApplied',
          error: 'Error: audio playback failed',
        },
      },
    ]),
  );
});

describe('Hexa Merge board radius (#348)', () => {
  /** A hexagon of radius `r` has `3·r·(r + 1) + 1` cells. */
  const cellsOf = (radius: number) => 3 * radius * (radius + 1) + 1;

  it('should_start_merge_on_the_cached_radius_when_one_is_cached', async () => {
    // Arrange: the content refresh cached radius 3.
    const database = new NodeSqliteDatabase();
    await new SqliteBoardConfigStore(new SqliteSchema(database)).replace(
      'hexa-merge',
      3,
    );
    const app = aWiredApp({ database, progressApi: new FakeProgressApi() });

    // Act
    const radius = await app.wiring.loadBoardRadius('hexa-merge');
    const game = aMergeGameIn(app, 7, radius);

    // Assert
    expect(radius).toBe(3);
    expect(game.view.board).toHaveLength(cellsOf(3));
  });

  it('should_start_merge_on_the_default_radius_when_nothing_is_cached', async () => {
    // Arrange: the refresh never reached the server.
    const app = aWiredApp({
      database: new NodeSqliteDatabase(),
      progressApi: new FakeProgressApi(),
    });

    // Act
    const radius = await app.wiring.loadBoardRadius('hexa-merge');
    const game = aMergeGameIn(app, 7, radius);

    // Assert: DEFAULT_MERGE_BOARD_RADIUS, the board of the statement.
    expect(radius).toBeUndefined();
    expect(game.view.board).toHaveLength(cellsOf(2));
  });

  it('should_start_merge_on_the_default_radius_when_the_cache_fails', async () => {
    // Arrange: a corrupt cached radius makes the store throw.
    const info = jest
      .spyOn(console, 'info')
      .mockImplementation(() => undefined);
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const database = new NodeSqliteDatabase();
    try {
      await new SqliteSchema(database).open();
      await database.run('INSERT INTO settings (key, value) VALUES (?, ?)', [
        'board-config:hexa-merge',
        'nine',
      ]);
      const app = aWiredApp({ database, progressApi: new FakeProgressApi() });

      // Act
      const radius = await app.wiring.loadBoardRadius('hexa-merge');
      const game = aMergeGameIn(app, 7, radius);

      // Assert: a game never fails to start because of the config.
      expect(radius).toBeUndefined();
      expect(game.view.board).toHaveLength(cellsOf(2));
    } finally {
      info.mockRestore();
      error.mockRestore();
    }
  });
});
