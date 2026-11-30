import { GetLeaderboardUseCase } from '@application/use-cases/get-leaderboard';
import {
  aSession,
  FakeAuthSessionStore,
  NOW,
} from '@test/builders/auth-test-builder';
import {
  aLeaderboardTable,
  FakeLeaderboardApi,
} from '@test/builders/leaderboard-test-builder';

const CLOCK = { now: () => NOW };

describe('GetLeaderboardUseCase', () => {
  it('should_return_the_table_and_username_when_the_session_is_active', async () => {
    // Arrange
    const table = aLeaderboardTable({ gameId: 'hexa-fit', levelId: 'fit-1' });
    const api = new FakeLeaderboardApi({ status: 'ok', table });
    const sessions = new FakeAuthSessionStore(
      aSession({ username: 'ronald', accessToken: 'tok-1' }),
    );
    const useCase = new GetLeaderboardUseCase({ api, sessions, clock: CLOCK });

    // Act
    const outcome = await useCase.execute({
      gameId: 'hexa-fit',
      levelId: 'fit-1',
    });

    // Assert
    expect(api.calls).toEqual([
      {
        query: { gameId: 'hexa-fit', levelId: 'fit-1' },
        accessToken: 'tok-1',
      },
    ]);
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'ok',
      table,
      username: 'ronald',
    });
  });

  it('should_ask_to_log_in_again_when_the_server_rejects_the_token', async () => {
    // Arrange
    const api = new FakeLeaderboardApi({ status: 'unauthorized' });
    const sessions = new FakeAuthSessionStore(aSession());
    const useCase = new GetLeaderboardUseCase({ api, sessions, clock: CLOCK });

    // Act
    const outcome = await useCase.execute({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({
      status: 'session-expired',
    });
  });

  it('should_report_offline_when_the_server_cannot_be_reached', async () => {
    // Arrange
    const api = new FakeLeaderboardApi({ status: 'unavailable' });
    const sessions = new FakeAuthSessionStore(aSession());
    const useCase = new GetLeaderboardUseCase({ api, sessions, clock: CLOCK });

    // Act
    const outcome = await useCase.execute({
      gameId: 'hexa-merge',
      levelId: null,
    });

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({ status: 'offline' });
  });

  it('should_report_not_found_when_the_level_has_no_table', async () => {
    // Arrange
    const api = new FakeLeaderboardApi({ status: 'not-found' });
    const sessions = new FakeAuthSessionStore(aSession());
    const useCase = new GetLeaderboardUseCase({ api, sessions, clock: CLOCK });

    // Act
    const outcome = await useCase.execute({
      gameId: 'hexa-sort',
      levelId: 'missing',
    });

    // Assert
    expect(outcome.isRight() && outcome.value).toEqual({ status: 'not-found' });
  });

  it('should_return_guest_without_calling_the_api_when_there_is_no_session', async () => {
    // Arrange
    const api = new FakeLeaderboardApi();
    const sessions = new FakeAuthSessionStore(null);
    const useCase = new GetLeaderboardUseCase({ api, sessions, clock: CLOCK });

    // Act
    const outcome = await useCase.execute({
      gameId: 'hexa-lines',
      levelId: null,
    });

    // Assert
    expect(api.calls).toEqual([]);
    expect(outcome.isRight() && outcome.value).toEqual({ status: 'guest' });
  });
});
