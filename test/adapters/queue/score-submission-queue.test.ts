import { InMemoryPendingScoreStore } from '@adapters/persistence/in-memory-pending-score-store';
import { ScoreSubmissionQueue } from '@adapters/queue/score-submission-queue';
import { Either } from '@application/common/either';
import type { SubmitPendingScoresReport } from '@application/use-cases/submit-pending-scores';
import {
  aSession,
  FakeAuthSessionStore,
  NOW,
} from '@test/builders/auth-test-builder';
import {
  aFinishedGame,
  aPendingScore,
  FakeIdGenerator,
} from '@test/builders/score-test-builder';

function queueWith(
  session: ReturnType<typeof aSession> | null,
  execute: () => Promise<Either<Error, SubmitPendingScoresReport>> = () =>
    Promise.resolve(Either.right({ sent: 0, dropped: 0, kept: 0 })),
) {
  const pending = new InMemoryPendingScoreStore();
  const submit = { calls: 0, execute: () => (submit.calls++, execute()) };
  const queue = new ScoreSubmissionQueue({
    pending,
    sessions: new FakeAuthSessionStore(session),
    ids: new FakeIdGenerator(),
    clock: { now: () => NOW },
    submit,
  });
  return { queue, pending, submit };
}

describe('ScoreSubmissionQueue', () => {
  it('should_store_the_score_with_a_new_session_id_and_the_user_id_when_enqueued', async () => {
    // Arrange
    const { queue, pending } = queueWith(aSession({ userId: 'user-1' }));

    // Act
    await queue.enqueue(aFinishedGame());
    await queue.enqueue(aFinishedGame());

    // Assert
    expect(await pending.list()).toEqual([
      aPendingScore({ sessionId: 'score-1' }),
      aPendingScore({ sessionId: 'score-2' }),
    ]);
  });

  it('should_start_a_submission_without_waiting_when_a_score_is_enqueued', async () => {
    // Arrange: the submission never finishes, like a server that hangs.
    const { queue, submit } = queueWith(
      aSession(),
      () => new Promise(() => undefined),
    );

    // Act
    await queue.enqueue(aFinishedGame());

    // Assert
    expect(submit.calls).toBe(1);
  });

  it('should_store_nothing_when_there_is_no_session', async () => {
    // Arrange
    const { queue, pending, submit } = queueWith(null);

    // Act
    await queue.enqueue(aFinishedGame());

    // Assert
    expect(await pending.list()).toEqual([]);
    expect(submit.calls).toBe(0);
  });

  it('should_not_fail_when_the_submission_throws', async () => {
    // Arrange
    const { queue, pending } = queueWith(aSession(), () =>
      Promise.reject(new Error('unexpected')),
    );

    // Act
    const enqueued = queue.enqueue(aFinishedGame());

    // Assert
    await expect(enqueued).resolves.toBeUndefined();
    expect(await pending.list()).toHaveLength(1);
  });
});
