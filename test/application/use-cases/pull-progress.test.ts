import { PullProgressUseCase } from '@application/use-cases/pull-progress';
import {
  aSession,
  FakeAuthSessionStore,
  NOW,
} from '@test/builders/auth-test-builder';
import {
  aLinesProgress,
  FakePendingProgressSyncStore,
  FakeProgressApi,
  SpySync,
} from '@test/builders/progress-sync-test-builder';
import { aFitProgress } from '@test/builders/progress-test-builder';
import { FakeProgressRepository } from '@test/builders/use-case-test-builder';

const USER = aSession().userId;

function aPull(api: FakeProgressApi, progress: FakeProgressRepository) {
  const pending = new FakePendingProgressSyncStore();
  const sync = new SpySync();
  const pull = new PullProgressUseCase({
    progress,
    pending,
    api,
    sessions: new FakeAuthSessionStore(aSession()),
    clock: { now: () => NOW },
    gameIds: ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'],
    sync,
  });
  return { pull, pending, sync };
}

describe('PullProgressUseCase', () => {
  it('should_merge_server_progress_into_local_when_a_session_starts', async () => {
    // Arrange: this phone has 1540 in Lines; the account reached 2000 on
    // another phone and played Fit there.
    const api = new FakeProgressApi();
    api.pullAnswer = {
      status: 'ok',
      progress: [aLinesProgress(2000), aFitProgress()],
    };
    const progress = new FakeProgressRepository([aLinesProgress(1540)]);
    const { pull } = aPull(api, progress);

    // Act
    await pull.execute();

    // Assert
    expect(await progress.findByGame('hexa-lines')).toEqual(
      aLinesProgress(2000),
    );
    expect(await progress.findByGame('hexa-fit')).toEqual(aFitProgress());
  });

  it('should_queue_every_local_game_when_a_guest_registers', async () => {
    // Arrange: a guest played Lines and Fit; the server has nothing yet.
    const progress = new FakeProgressRepository([
      aLinesProgress(),
      aFitProgress(),
    ]);
    const { pull, pending, sync } = aPull(new FakeProgressApi(), progress);

    // Act
    await pull.execute();

    // Assert
    expect(pending.entries).toEqual([
      { userId: USER, gameId: 'hexa-lines' },
      { userId: USER, gameId: 'hexa-fit' },
    ]);
    expect(sync.runs).toBe(1);
  });
});
