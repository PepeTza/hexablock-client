import { Either } from '../common/either';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { ILogger } from '../ports/logger';
import type { IPendingScoreStore } from '../ports/pending-score-store';
import type { IScoreApi } from '../ports/score-api';
import type { AsyncCommandService } from './use-case';

/** How many queued scores left the queue, and how many stay for later. */
export interface SubmitPendingScoresReport {
  readonly sent: number;
  readonly dropped: number;
  readonly kept: number;
}

/** Ports injected into `SubmitPendingScoresUseCase` (DIP). */
export interface SubmitPendingScoresDeps {
  readonly pending: IPendingScoreStore;
  readonly api: IScoreApi;
  readonly sessions: Pick<IAuthSessionStore, 'loadActive'>;
  readonly logger: ILogger;
}

/**
 * CU-13 submit score: sends the queued scores of the logged-in account, one
 * by one, and removes those the server settled. Accepted scores and those
 * rejected as implausible (`422`, not told to the player, RN-43) or malformed
 * (`400`, logged) leave the queue; a rejected token (`401`) stops the run and
 * keeps every remaining score queued until the next login (CU-11 A5); the
 * rest stay for a later attempt (A2, A3). Without an active session nothing is
 * sent; another account's scores wait for that account (#74: logout settles
 * them, RN-42).
 *
 * Runs one at a time: a call made while another is sending waits for it and
 * then reads the queue again, so finishing a game and logging in at the same
 * moment never send the same score twice.
 */
export class SubmitPendingScoresUseCase implements AsyncCommandService<
  void,
  SubmitPendingScoresReport
> {
  private latest: Promise<unknown> = Promise.resolve();

  constructor(private readonly deps: SubmitPendingScoresDeps) {}

  execute(): Promise<Either<Error, SubmitPendingScoresReport>> {
    const run = this.latest.then(() => this.submitAll());
    this.latest = run.catch(() => undefined);
    return run;
  }

  private async submitAll(): Promise<Either<Error, SubmitPendingScoresReport>> {
    const queued = await this.deps.pending.list();
    const session = await this.deps.sessions.loadActive();
    if (session === null)
      return Either.right({ sent: 0, dropped: 0, kept: queued.length });

    let sent = 0;
    let dropped = 0;
    for (const score of queued) {
      if (score.userId !== session.userId) continue;
      const result = await this.deps.api.submit(score, session.accessToken);
      if (result === 'unauthorized') break;
      if (result === 'retry-later') continue;
      if (result === 'invalid')
        this.deps.logger.warn('Score dropped: rejected as malformed', {
          gameId: score.gameId,
          sessionId: score.sessionId,
        });
      await this.deps.pending.remove(score.sessionId);
      if (result === 'accepted') sent += 1;
      else dropped += 1;
    }
    return Either.right({
      sent,
      dropped,
      kept: queued.length - sent - dropped,
    });
  }
}
