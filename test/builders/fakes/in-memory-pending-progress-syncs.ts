import type { IAccountLocalData } from '@application/ports/account-local-data';
import type {
  IPendingProgressSyncStore,
  PendingProgressSync,
} from '@application/ports/pending-progress-sync-store';

/**
 * Fake: the outbox of progress syncs, kept in memory. Like the real store it
 * holds one entry per account and variant.
 */
export class InMemoryPendingProgressSyncs
  implements IPendingProgressSyncStore, IAccountLocalData
{
  private queued: readonly PendingProgressSync[] = [];

  add(entry: PendingProgressSync): Promise<void> {
    if (!this.queued.some((each) => same(each, entry)))
      this.queued = [...this.queued, entry];
    return Promise.resolve();
  }

  list(): Promise<readonly PendingProgressSync[]> {
    return Promise.resolve(this.queued);
  }

  remove(entry: PendingProgressSync): Promise<void> {
    this.queued = this.queued.filter((each) => !same(each, entry));
    return Promise.resolve();
  }

  countUnsent(userId: string): Promise<number> {
    return Promise.resolve(
      this.queued.filter((each) => each.userId === userId).length,
    );
  }

  erase(userId: string): Promise<void> {
    this.queued = this.queued.filter((each) => each.userId !== userId);
    return Promise.resolve();
  }

  /** Every entry still waiting, in the order it was queued. */
  entries(): readonly PendingProgressSync[] {
    return this.queued;
  }
}

function same(a: PendingProgressSync, b: PendingProgressSync): boolean {
  return a.userId === b.userId && a.gameId === b.gameId;
}
