import { SyncProgressUseCase } from '@application/use-cases/sync-progress';
import {
  aSession,
  FakeAuthSessionStore,
  NOW,
} from '@test/builders/auth-test-builder';
import {
  aLinesProgress,
  FakePendingProgressSyncStore,
  FakeProgressApi,
} from '@test/builders/progress-sync-test-builder';
import { aFitProgress } from '@test/builders/progress-test-builder';
import {
  FakeLogger,
  FakeProgressRepository,
} from '@test/builders/use-case-test-builder';

const USER = aSession().userId;

function aSync(
  overrides: {
    readonly api?: FakeProgressApi;
    readonly progress?: FakeProgressRepository;
    readonly pending?: FakePendingProgressSyncStore;
    readonly sessions?: FakeAuthSessionStore;
  } = {},
) {
  const deps = {
    api: overrides.api ?? new FakeProgressApi(),
    progress:
      overrides.progress ?? new FakeProgressRepository([aLinesProgress()]),
    pending: overrides.pending ?? new FakePendingProgressSyncStore(),
    sessions: overrides.sessions ?? new FakeAuthSessionStore(aSession()),
    clock: { now: () => NOW },
    logger: new FakeLogger(),
  };
  return { ...deps, sync: new SyncProgressUseCase(deps) };
}

describe('SyncProgressUseCase', () => {
  it('should_store_the_merged_progress_when_the_server_answers', async () => {
    // Arrange: another phone already reached 2000 in Hexa Lines.
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({
      status: 'merged',
      progress: aLinesProgress(2000),
    });
    const { sync, pending, progress } = aSync({ api });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    const result = await sync.execute();

    // Assert
    expect(await progress.findByGame('hexa-lines')).toEqual(
      aLinesProgress(2000),
    );
    expect(pending.entries).toEqual([]);
    expect(result.isRight() && result.value.synced).toBe(1);
  });

  it('should_keep_local_levels_in_progress_when_the_server_merges', async () => {
    // Arrange: fit-03 was started here and is not completed, so the server
    // never hears of it.
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({
      status: 'merged',
      progress: aFitProgress({
        levels: { 'fit-01': { completed: true, bestScore: 990, stars: 3 } },
      }),
    });
    const progress = new FakeProgressRepository([aFitProgress()]);
    const { sync, pending } = aSync({ api, progress });
    await pending.add({ userId: USER, gameId: 'hexa-fit' });

    // Act
    await sync.execute();

    // Assert
    expect((await progress.findByGame('hexa-fit'))?.levels).toEqual({
      'fit-01': { completed: true, bestScore: 990, stars: 3 },
      'fit-03': { completed: false, bestScore: 0, stars: 0 },
    });
  });

  it('should_keep_the_entry_when_the_network_fails', async () => {
    // Arrange
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({ status: 'retry-later' });
    const { sync, pending } = aSync({ api });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    const result = await sync.execute();

    // Assert
    expect(pending.entries).toHaveLength(1);
    expect(result.isRight() && result.value).toEqual({
      synced: 0,
      dropped: 0,
      kept: 1,
      unreachable: 1,
    });
  });

  it('should_drop_the_entry_when_the_server_rejects_it_as_invalid', async () => {
    // Arrange
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({ status: 'invalid' });
    const { sync, pending, logger } = aSync({ api });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert
    expect(pending.entries).toEqual([]);
    expect(logger.warnings).toHaveLength(1);
  });

  it('should_keep_the_entry_when_the_token_expired', async () => {
    // Arrange
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({ status: 'unauthorized' });
    const { sync, pending } = aSync({ api });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    const result = await sync.execute();

    // Assert: kept, but not worth retrying until the player logs in again.
    expect(pending.entries).toHaveLength(1);
    expect(result.isRight() && result.value.unreachable).toBe(0);
  });

  it('should_send_only_the_active_account_entries_when_another_account_queued_some', async () => {
    // Arrange
    const { sync, pending, api } = aSync();
    const other = { userId: 'someone-else', gameId: 'hexa-lines' };
    await pending.add(other);
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert
    expect(api.pushed).toHaveLength(1);
    expect(pending.entries).toEqual([other]);
  });

  it('should_send_nothing_when_there_is_no_session', async () => {
    // Arrange
    const { sync, pending, api } = aSync({
      sessions: new FakeAuthSessionStore(null),
    });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert
    expect(api.pushed).toEqual([]);
    expect(pending.entries).toHaveLength(1);
  });

  it('should_keep_the_newer_progress_when_a_game_finishes_during_the_push', async () => {
    // Arrange: while 1540 is on its way, a game finishes with 1800.
    const progress = new FakeProgressRepository([aLinesProgress(1540)]);
    const api = new FakeProgressApi();
    api.pushAnswer = (sent) => {
      void progress.save(aLinesProgress(1800));
      return { status: 'merged', progress: sent };
    };
    const { sync, pending } = aSync({ api, progress });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert: 1800 is kept, and stays queued to be sent too.
    expect(await progress.findByGame('hexa-lines')).toEqual(
      aLinesProgress(1800),
    );
    expect(pending.entries).toEqual([{ userId: USER, gameId: 'hexa-lines' }]);
  });

  it('should_wait_for_the_running_sync_when_called_twice', async () => {
    // Arrange: the first push waits until it is released.
    const api = new FakeProgressApi();
    let inFlight = 0;
    let most = 0;
    let release = (): void => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const push = api.push.bind(api);
    api.push = async (progress) => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      await released;
      inFlight -= 1;
      return push(progress);
    };
    const { sync, pending } = aSync({ api });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    const first = sync.execute();
    const second = sync.execute();
    release();
    await Promise.all([first, second]);

    // Assert: never two pushes at once, and the entry was sent once.
    expect(most).toBe(1);
    expect(api.pushed).toHaveLength(1);
  });

  it('should_send_nothing_when_the_session_expired', async () => {
    // Arrange
    const { sync, pending, api } = aSync({
      sessions: new FakeAuthSessionStore(aSession({ expiresAt: NOW - 1 })),
    });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert
    expect(api.pushed).toEqual([]);
    expect(pending.entries).toHaveLength(1);
  });

  it('should_drop_the_entry_when_local_progress_is_missing', async () => {
    // Arrange
    const { sync, pending, api } = aSync({
      progress: new FakeProgressRepository([]),
    });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });

    // Act
    await sync.execute();

    // Assert
    expect(api.pushed).toEqual([]);
    expect(pending.entries).toEqual([]);
  });

  it('should_stop_at_the_first_rejected_token_when_several_games_wait', async () => {
    // Arrange
    const api = new FakeProgressApi();
    api.pushAnswer = () => ({ status: 'unauthorized' });
    const progress = new FakeProgressRepository([
      aLinesProgress(),
      aFitProgress(),
    ]);
    const { sync, pending } = aSync({ api, progress });
    await pending.add({ userId: USER, gameId: 'hexa-lines' });
    await pending.add({ userId: USER, gameId: 'hexa-fit' });

    // Act
    const result = await sync.execute();

    // Assert
    expect(api.pushed).toHaveLength(1);
    expect(pending.entries).toHaveLength(2);
    expect(result.isRight() && result.value.kept).toBe(2);
  });
});
