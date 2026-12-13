import { SqliteBoardConfigStore } from '@adapters/persistence/sqlite-board-config-store';
import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import { createAppServices } from '@frameworks/composition-root';
import { FIT_LEVELS } from '@frameworks/fit-levels';
import { SORT_LEVELS } from '@frameworks/sort-levels';
import { HexDirection } from '@domain/engine/hex/hex-geometry';
import { FakeAppActivity } from '@test/builders/game-session-test-builder';
import {
  aFitGameIn,
  aLinesGameIn,
  aMergeGameIn,
  aSortGameIn,
  aWiredApp,
} from '@test/builders/app-services-test-builder';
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
import { FakeAudioPlayer } from '@test/builders/audio-test-builder';
import { RecordingLogger } from '@test/builders/fakes/recording-logger';
import { NodeSqliteDatabase } from '@test/builders/node-sqlite-database';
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
