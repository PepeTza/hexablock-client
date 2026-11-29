import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import type { Either } from '@application/common/either';
import type { ILogger } from '@application/ports/logger';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { ScoreSubmissionResult } from '@application/ports/score-api';
import { SubmitPendingScoresUseCase } from '@application/use-cases/submit-pending-scores';
import {
  aSession,
  FakeAuthSessionStore,
  NOW,
} from '@test/builders/auth-test-builder';
import { aPendingScore, FakeScoreApi } from '@test/builders/score-test-builder';

function expectRight<T>(outcome: Either<Error, T>): T {
  if (outcome.isLeft()) {
    throw outcome.value;
  }
  return outcome.value;
}

async function submitWith(
  options: {
    readonly queued?: readonly PendingScore[];
    readonly results?: readonly ScoreSubmissionResult[];
    readonly session?: ReturnType<typeof aSession> | null;
  } = {},
) {
  const pending = new InMemoryPendingScoreStore();
  for (const score of options.queued ?? [aPendingScore()])
    await pending.add(score);
  const api = new FakeScoreApi(options.results);
  const warnings: string[] = [];
  const logger: ILogger = {
    info: () => undefined,
    warn: (message) => {
      warnings.push(message);
    },
    error: () => undefined,
  };
  const useCase = new SubmitPendingScoresUseCase({
    pending,
    api,
    sessions: new FakeAuthSessionStore(
      options.session === undefined ? aSession() : options.session,
    ),
    clock: { now: () => NOW },
    logger,
  });
  return { useCase, pending, api, warnings };
}

describe('SubmitPendingScoresUseCase', () => {
  it('should_remove_the_score_when_the_server_accepts_it', async () => {
    // Arrange
    const { useCase, pending, api } = await submitWith();

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 1, dropped: 0, kept: 0 });
    expect(api.calls[0]?.accessToken).toBe('synthetic-token');
    expect(await pending.list()).toEqual([]);
  });

  it('should_drop_the_score_silently_when_the_server_finds_it_implausible', async () => {
    // Arrange
    const { useCase, pending, warnings } = await submitWith({
      results: ['implausible'],
    });

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 0, dropped: 1, kept: 0 });
    expect(await pending.list()).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('should_drop_the_score_and_warn_when_the_server_rejects_its_format', async () => {
    // Arrange
    const { useCase, pending, warnings } = await submitWith({
      results: ['invalid'],
    });

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 0, dropped: 1, kept: 0 });
    expect(await pending.list()).toEqual([]);
    expect(warnings).toEqual(['Score dropped: rejected as malformed']);
  });

  it('should_keep_the_score_when_the_server_asks_to_retry_later', async () => {
    // Arrange
    const { useCase, pending } = await submitWith({ results: ['retry-later'] });

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 0, dropped: 0, kept: 1 });
    expect(await pending.list()).toEqual([aPendingScore()]);
  });

  it.each([
    ['no session', null],
    ['an expired session', aSession({ expiresAt: NOW })],
  ])('should_keep_every_score_when_there_is_%s', async (_case, session) => {
    // Arrange
    const { useCase, pending, api } = await submitWith({ session });

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 0, dropped: 0, kept: 1 });
    expect(api.calls).toEqual([]);
    expect(await pending.list()).toHaveLength(1);
  });

  it('should_not_send_a_score_of_another_account_when_a_different_user_is_logged_in', async () => {
    // Arrange
    const { useCase, pending, api } = await submitWith({
      queued: [aPendingScore({ userId: 'user-a' })],
      session: aSession({ userId: 'user-b' }),
    });

    // Act
    const report = expectRight(await useCase.execute());

    // Assert
    expect(report).toEqual({ sent: 0, dropped: 0, kept: 1 });
    expect(api.calls).toEqual([]);
    expect(await pending.list()).toHaveLength(1);
  });

  it('should_send_the_same_session_id_when_retrying_a_kept_score', async () => {
    // Arrange
    const { useCase, api } = await submitWith({
      results: ['retry-later', 'accepted'],
    });

    // Act
    await useCase.execute();
    await useCase.execute();

    // Assert
    expect(api.calls.map(({ score }) => score.sessionId)).toEqual([
      'score-1',
      'score-1',
    ]);
  });

  it('should_send_each_score_once_when_two_submissions_start_together', async () => {
    // Arrange
    const { useCase, api } = await submitWith();

    // Act
    await Promise.all([useCase.execute(), useCase.execute()]);

    // Assert
    expect(api.calls).toHaveLength(1);
  });
});
