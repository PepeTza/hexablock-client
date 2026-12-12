import { GetLeaderboardTestAPI } from '@test/builders/leaderboard/get-leaderboard-test-api';

describe('GetLeaderboardUseCase', () => {
  let api: GetLeaderboardTestAPI;

  beforeEach(() => {
    api = new GetLeaderboardTestAPI();
  });

  it('should_return_the_table_and_username_when_the_session_is_active', async () => {
    // Given (CU-14)
    api.givenTheServerHasTheTable('hexa-fit', 'fit-1');

    // When
    await api.whenThePlayerOpensTheLeaderboard('hexa-fit', 'fit-1');

    // Then
    api.thenTheTableIsShownWithTheUsername();
  });

  it('should_ask_to_log_in_again_when_the_server_rejects_the_token', async () => {
    // Given (CU-11 A5)
    api.givenTheServerHasTheTable('hexa-lines').givenTheServerRejectsTheToken();

    // When
    await api.whenThePlayerOpensTheLeaderboard('hexa-lines');

    // Then
    api.thenThePlayerIsAskedToLogInAgain();
  });

  it('should_report_offline_when_the_server_cannot_be_reached', async () => {
    // Given (CU-14 A2)
    api.givenTheServerHasTheTable('hexa-merge').givenTheServerIsOffline();

    // When
    await api.whenThePlayerOpensTheLeaderboard('hexa-merge');

    // Then
    api.thenItIsReportedOffline();
  });

  it('should_report_not_found_when_the_level_has_no_table', async () => {
    // Given
    api.givenTheServerHasTheTable('hexa-sort', 'sort-01');

    // When
    await api.whenThePlayerOpensTheLeaderboard('hexa-sort', 'missing');

    // Then
    api.thenItIsReportedNotFound();
  });

  it.each(['none', 'expired'] as const)(
    'should_return_guest_when_the_session_is_%s',
    async (session) => {
      // Given (CU-14 A1)
      api.givenTheServerHasTheTable('hexa-lines').givenTheSessionIs(session);

      // When
      await api.whenThePlayerOpensTheLeaderboard('hexa-lines');

      // Then
      api.thenThePlayerIsTreatedAsAGuest();
    },
  );
});
