import {
  mergeProgress,
  type PlayerProgress,
} from '@domain/progress/player-progress';

import { Either } from '../common/either';
import { ProgressUpdateQueue } from '../common/progress-update-queue';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import { isSessionExpired } from '../ports/auth-session-store';
import type { IClock, ILogger } from '../ports/logger';
import type { IPendingProgressSyncStore } from '../ports/pending-progress-sync-store';
import type { IProgressApi } from '../ports/progress-api';
import type { IProgressRepository } from '../ports/progress-repository';
import type { AsyncCommandService } from './use-case';

/** What one run of the sync did with the queued variants. */
export interface SyncProgressReport {
  readonly synced: number;
  readonly dropped: number;
  readonly kept: number;
  /** Kept because the server could not be reached: worth trying again soon. */
  readonly unreachable: number;
}

/** Ports injected into `SyncProgressUseCase` (DIP). */
export interface SyncProgressDeps {
  readonly pending: IPendingProgressSyncStore;
  readonly progress: IProgressRepository;
  readonly api: IProgressApi;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly clock: IClock;
  readonly logger: ILogger;
  readonly progressUpdates?: ProgressUpdateQueue;
}

/**
 * CU-12 sync progress: sends each queued variant of the logged-in account
 * with its saved progress, stores what the server merged (RN-36) and removes
 * it from the queue. Progress the server rejects as malformed (`400`) leaves
 * the queue, logged, because sending it again cannot help; an unreachable
 * server keeps it for a later run (A1), and an expired token stops the run
 * (CU-11 A5). Progress that changed while it was being sent stays queued, so
 * the newer version is sent too. Without
 * an active session nothing is sent (RN-35); another account's entries wait.
 *
 * Runs one at a time: a call made while another is sending waits for it and
 * then reads the queue again.
 */
export class SyncProgressUseCase implements AsyncCommandService<
  void,
  SyncProgressReport
> {
  private latest: Promise<unknown> = Promise.resolve();
  private readonly progressUpdates: ProgressUpdateQueue;

  constructor(private readonly deps: SyncProgressDeps) {
    this.progressUpdates = deps.progressUpdates ?? new ProgressUpdateQueue();
  }

  execute(): Promise<Either<Error, SyncProgressReport>> {
    const run = this.latest.then(() => this.syncAll());
    this.latest = run.catch(() => undefined);
    return run;
  }

  private async syncAll(): Promise<Either<Error, SyncProgressReport>> {
    const queued = await this.deps.pending.list();
    const session = await this.deps.sessions.load();
    if (session === null || isSessionExpired(session, this.deps.clock.now()))
      return Either.right({
        synced: 0,
        dropped: 0,
        kept: queued.length,
        unreachable: 0,
      });

    let synced = 0;
    let dropped = 0;
    let unreachable = 0;
    for (const entry of queued) {
      if (entry.userId !== session.userId) continue;
      const sent = await this.deps.progress.findByGame(entry.gameId);
      if (sent === null) {
        await this.deps.pending.remove(entry);
        dropped += 1;
        continue;
      }
      const result = await this.deps.api.push(sent, session.accessToken);
      if (result.status === 'retry-later') {
        unreachable += 1;
        continue;
      }
      // An expired token fails for every entry: the rest wait (CU-11 A5).
      if (result.status === 'unauthorized') break;
      // A game may have finished while the push was on its way: re-read, merge,
      // save and clear the entry in one turn so a finish cannot interleave.
      const outcome = await this.progressUpdates.run(entry.gameId, async () => {
        const current =
          (await this.deps.progress.findByGame(entry.gameId)) ?? sent;
        if (result.status === 'invalid')
          this.deps.logger.warn(
            'Progress sync dropped: rejected as malformed',
            { gameId: entry.gameId },
          );
        else
          await this.deps.progress.save(
            mergeProgress(current, result.progress),
          );
        // Changed meanwhile: the entry stays, so the newer progress is sent too.
        if (!sameProgress(current, sent)) return 'kept';
        await this.deps.pending.remove(entry);
        return result.status === 'invalid' ? 'dropped' : 'synced';
      });
      if (outcome === 'dropped') dropped += 1;
      else if (outcome === 'synced') synced += 1;
    }
    return Either.right({
      synced,
      dropped,
      kept: queued.length - synced - dropped,
      unreachable,
    });
  }
}

function sameProgress(a: PlayerProgress, b: PlayerProgress): boolean {
  const levels = Object.keys(a.levels);
  return (
    a.highScore === b.highScore &&
    levels.length === Object.keys(b.levels).length &&
    levels.every((levelId) => {
      const x = a.levels[levelId];
      const y = Object.hasOwn(b.levels, levelId)
        ? b.levels[levelId]
        : undefined;
      return (
        x !== undefined &&
        y !== undefined &&
        x.completed === y.completed &&
        x.bestScore === y.bestScore &&
        x.stars === y.stars
      );
    })
  );
}
