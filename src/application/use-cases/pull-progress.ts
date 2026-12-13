import type { GameId } from '@domain/progress/player-progress';
import { mergeProgress } from '@domain/progress/player-progress';

import { Either } from '../common/either';
import { ProgressUpdateQueue } from '../common/progress-update-queue';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import { isSessionExpired } from '../ports/auth-session-store';
import type { IClock } from '../ports/logger';
import type { IPendingProgressSyncStore } from '../ports/pending-progress-sync-store';
import type { IProgressApi } from '../ports/progress-api';
import type { IProgressRepository } from '../ports/progress-repository';
import type { AsyncCommandService } from './use-case';
import type { SyncProgressReport } from './sync-progress';

/** What a pull did: variants brought from the server and queued to send. */
export interface PullProgressReport {
  readonly pulled: number;
  readonly queued: number;
}

/** Ports injected into `PullProgressUseCase` (DIP). */
export interface PullProgressDeps {
  readonly progress: IProgressRepository;
  readonly pending: IPendingProgressSyncStore;
  readonly api: IProgressApi;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly clock: IClock;
  /** The variants the app knows, so each one's local progress is queued. */
  readonly gameIds: readonly GameId[];
  readonly sync: AsyncCommandService<void, SyncProgressReport>;
  readonly progressUpdates?: ProgressUpdateQueue;
}

/**
 * CU-11 step 3 and CU-10 step 7, when a session starts: brings the account's
 * progress from every phone (`GET /progress`) and merges it into the local
 * one keeping the best (RN-36), then queues every variant played here, so
 * what was played as a guest goes up to the account (CU-12 A3), and starts
 * the sync without waiting for it. If the server cannot be reached the local
 * progress is still queued and sent later.
 */
export class PullProgressUseCase implements AsyncCommandService<
  void,
  PullProgressReport
> {
  private readonly progressUpdates: ProgressUpdateQueue;

  constructor(private readonly deps: PullProgressDeps) {
    this.progressUpdates = deps.progressUpdates ?? new ProgressUpdateQueue();
  }

  async execute(): Promise<Either<Error, PullProgressReport>> {
    const session = await this.deps.sessions.load();
    if (session === null || isSessionExpired(session, this.deps.clock.now()))
      return Either.right({ pulled: 0, queued: 0 });

    let pulled = 0;
    const answer = await this.deps.api.pull(session.accessToken);
    if (answer.status === 'ok') {
      for (const remote of answer.progress) {
        await this.progressUpdates.run(remote.gameId, async () => {
          const local = await this.deps.progress.findByGame(remote.gameId);
          await this.deps.progress.save(
            local === null ? remote : mergeProgress(local, remote),
          );
        });
        pulled += 1;
      }
    }

    let queued = 0;
    for (const gameId of this.deps.gameIds) {
      if ((await this.deps.progress.findByGame(gameId)) === null) continue;
      await this.deps.pending.add({ userId: session.userId, gameId });
      queued += 1;
    }
    void this.deps.sync.execute().catch(() => undefined);
    return Either.right({ pulled, queued });
  }
}
