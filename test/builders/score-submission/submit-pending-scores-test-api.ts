import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import type { Either } from '@application/common/either';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { ScoreSubmissionResult } from '@application/ports/score-api';
import {
  type SubmitPendingScoresReport,
  SubmitPendingScoresUseCase,
} from '@application/use-cases/submit-pending-scores';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import {
  type SessionState,
  storedSessionFor,
} from '../auth-session/session-state';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { InMemoryScoreServer } from '../fakes/in-memory-score-server';
import { RecordingLogger } from '../fakes/recording-logger';
import { PendingScoreMother } from './pending-score-mother';

type Owner = 'player' | 'another-account';

/**
 * Testing API: the outbox sends the queued scores (CU-13). `given` records
 * whose scores wait, the session and what the server answers; `when` runs
 * `SubmitPendingScoresUseCase` with the outbox, the score server fake and a
 * recording logger; `then` checks the report, the outbox and the server's
 * leaderboard.
 */
export class SubmitPendingScoresTestAPI {
  private readonly owners: Owner[] = [];
  private session: SessionState = 'active';
  private answers: readonly ScoreSubmissionResult[] = ['accepted'];
  private readonly logger = new RecordingLogger();
  private readonly pending = new InMemoryPendingScoreStore();
  private server: InMemoryScoreServer | undefined;
  private useCase: SubmitPendingScoresUseCase | undefined;
  private outcome: Either<Error, SubmitPendingScoresReport> | undefined;

  givenAQueuedScoreOfThePlayer(): this {
    this.owners.push('player');
    return this;
  }

  givenAQueuedScoreOfAnotherAccount(): this {
    this.owners.push('another-account');
    return this;
  }

  /** Answers in order, then repeats the last one. */
  givenTheServerAnswers(...answers: ScoreSubmissionResult[]): this {
    this.answers = answers;
    return this;
  }

  givenTheSessionIs(state: Exclude<SessionState, 'active'>): this {
    this.session = state;
    return this;
  }

  async whenTheScoresAreSent(): Promise<this> {
    this.outcome = await (await this.theUseCase()).execute();
    return this;
  }

  async whenTheScoresAreSentAgain(): Promise<this> {
    return this.whenTheScoresAreSent();
  }

  async whenTwoSubmissionsStartTogether(): Promise<this> {
    const useCase = await this.theUseCase();
    [this.outcome] = await Promise.all([useCase.execute(), useCase.execute()]);
    return this;
  }

  thenTheReportIs(report: SubmitPendingScoresReport): this {
    expect(this.theReport()).toEqual(report);
    return this;
  }

  thenTheOutboxIsEmpty(): Promise<this> {
    return this.thenTheOutboxHolds();
  }

  /** The queued scores of these owners are still waiting, in order. */
  async thenTheOutboxHolds(...owners: Owner[]): Promise<this> {
    this.theReport();
    expect(await this.pending.list()).toEqual(owners.map(scoreOf));
    return this;
  }

  /** The leaderboard took the player's score exactly once. */
  thenTheLeaderboardTookTheScoreOnce(): this {
    expect(this.theServer().acceptedSessionIds()).toEqual([
      PendingScoreMother.aScoreOfThePlayer().sessionId,
    ]);
    return this;
  }

  thenTheLeaderboardTookNothing(): this {
    this.theReport();
    expect(this.theServer().acceptedSessionIds()).toEqual([]);
    return this;
  }

  thenTheDropIsWarned(): this {
    this.theReport();
    expect(this.logger.warnings().map(({ message }) => message)).toEqual([
      'Score dropped: rejected as malformed',
    ]);
    return this;
  }

  thenNothingIsWarned(): this {
    this.theReport();
    expect(this.logger.warnings()).toEqual([]);
    return this;
  }

  private async theUseCase(): Promise<SubmitPendingScoresUseCase> {
    if (this.useCase !== undefined) return this.useCase;
    for (const owner of this.owners) await this.pending.add(scoreOf(owner));
    const account = AuthSessionMother.aPlayer();
    this.server = new InMemoryScoreServer(account.accessToken, this.answers);
    this.useCase = new SubmitPendingScoresUseCase({
      pending: this.pending,
      api: this.server,
      sessions: new InMemoryAuthSessionStore(storedSessionFor(this.session)),
      clock: { now: () => NOW },
      logger: this.logger,
    });
    return this.useCase;
  }

  private theReport(): SubmitPendingScoresReport {
    if (this.outcome === undefined) {
      throw new Error(
        'SubmitPendingScoresTestAPI: call a when…() method first',
      );
    }
    return this.outcome.fold(
      (error) => {
        throw error;
      },
      (report) => report,
    );
  }

  private theServer(): InMemoryScoreServer {
    if (this.server === undefined) {
      throw new Error(
        'SubmitPendingScoresTestAPI: call a when…() method first',
      );
    }
    return this.server;
  }
}

function scoreOf(owner: Owner): PendingScore {
  return owner === 'player'
    ? PendingScoreMother.aScoreOfThePlayer()
    : PendingScoreMother.aScoreOfAnotherAccount();
}
