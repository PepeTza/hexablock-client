import type { IAuthSessionStore } from '@application/ports/auth-session-store';
import type { IPendingProgressSyncStore } from '@application/ports/pending-progress-sync-store';
import type { IProgressSyncQueue } from '@application/ports/progress-sync-queue';
import type { SyncProgressReport } from '@application/use-cases/sync-progress';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import type { GameId } from '@domain/progress/player-progress';

/** Dependencies of `ProgressSyncQueue`, wired in the composition root. */
export interface ProgressSyncQueueDeps {
  readonly pending: IPendingProgressSyncStore;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly sync: AsyncCommandService<void, SyncProgressReport>;
}

/**
 * Outbox for progress (CU-07 step 4, CU-12): queues the variant for the
 * logged-in account and starts the sync without waiting for it, so finishing
 * a game never waits on the network (RF-27). Guests queue nothing (CU-07 A2).
 */
export class ProgressSyncQueue implements IProgressSyncQueue {
  constructor(private readonly deps: ProgressSyncQueueDeps) {}

  async enqueue(gameId: GameId): Promise<void> {
    const session = await this.deps.sessions.load();
    if (session === null) return;
    await this.deps.pending.add({ userId: session.userId, gameId });
    void this.deps.sync.execute().catch(() => undefined);
  }
}
