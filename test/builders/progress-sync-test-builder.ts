import { Either } from '@application/common/either';
import type { IAccountLocalData } from '@application/ports/account-local-data';
import type {
  IPendingProgressSyncStore,
  PendingProgressSync,
} from '@application/ports/pending-progress-sync-store';
import type {
  IProgressApi,
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import type { SyncProgressReport } from '@application/use-cases/sync-progress';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { PlayerProgress } from '@domain/progress/player-progress';

/** Test Doubles for the progress sync (CU-12). */

/** Answers pushes with the merge the server would do, unless scripted. */
export class FakeProgressApi implements IProgressApi {
  readonly pushed: PlayerProgress[] = [];
  pushAnswer: ((progress: PlayerProgress) => ProgressPushResult) | null = null;
  pullAnswer: ProgressPullResult = { status: 'ok', progress: [] };

  push(progress: PlayerProgress): Promise<ProgressPushResult> {
    this.pushed.push(progress);
    return Promise.resolve(
      this.pushAnswer?.(progress) ?? { status: 'merged', progress },
    );
  }

  pull(): Promise<ProgressPullResult> {
    return Promise.resolve(this.pullAnswer);
  }
}

export class FakePendingProgressSyncStore
  implements IPendingProgressSyncStore, IAccountLocalData
{
  entries: PendingProgressSync[] = [];

  add(entry: PendingProgressSync): Promise<void> {
    if (!this.entries.some((each) => same(each, entry)))
      this.entries.push(entry);
    return Promise.resolve();
  }

  list(): Promise<readonly PendingProgressSync[]> {
    return Promise.resolve([...this.entries]);
  }

  remove(entry: PendingProgressSync): Promise<void> {
    this.entries = this.entries.filter((each) => !same(each, entry));
    return Promise.resolve();
  }

  countUnsent(userId: string): Promise<number> {
    return Promise.resolve(
      this.entries.filter((each) => each.userId === userId).length,
    );
  }

  erase(userId: string): Promise<void> {
    this.entries = this.entries.filter((each) => each.userId !== userId);
    return Promise.resolve();
  }
}

/** Counts the syncs started. */
export class SpySync implements AsyncCommandService<void, SyncProgressReport> {
  runs = 0;

  execute(): Promise<Either<Error, SyncProgressReport>> {
    this.runs += 1;
    return Promise.resolve(
      Either.right({ synced: 0, dropped: 0, kept: 0, unreachable: 0 }),
    );
  }
}

/** Object Mother: Hexa Lines progress with a high score. */
export function aLinesProgress(highScore = 1540): PlayerProgress {
  return { gameId: 'hexa-lines', highScore, levels: {} };
}

function same(a: PendingProgressSync, b: PendingProgressSync): boolean {
  return a.userId === b.userId && a.gameId === b.gameId;
}
