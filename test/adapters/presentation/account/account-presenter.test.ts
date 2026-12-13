import { AccountPresenterTestAPI } from '@test/builders/app-presenters/account-presenter-test-api';
import type { UseCaseFailure } from '@test/builders/app-presenters/failing-use-case';

const UNEXPECTED = 'Something went wrong. Try again.';
const FAILURES: UseCaseFailure[] = ['returns-an-error', 'throws'];

describe('AccountPresenter', () => {
  let account: AccountPresenterTestAPI;

  beforeEach(() => {
    account = new AccountPresenterTestAPI();
  });

  it('should_show_the_username_when_a_session_exists', async () => {
    // Given: the player's session is stored (the default).

    // When
    await account.whenTheScreenLoads();

    // Then
    account.thenTheAccountShows('logged-in', 'Logged in as test_player');
  });

  it('should_show_guest_when_no_session_exists', async () => {
    // Given
    account.givenTheStoredSessionIs('none');

    // When
    await account.whenTheScreenLoads();

    // Then
    account.thenTheAccountShows('guest', 'Playing as a guest');
  });

  it('should_show_guest_when_the_stored_session_cannot_be_read', async () => {
    // Given
    account.givenTheStoredSessionCannotBeRead();

    // When
    await account.whenTheScreenLoads();

    // Then
    account.thenTheAccountShows('guest', 'Playing as a guest');
  });

  it('should_show_session_expired_when_the_stored_session_has_expired', async () => {
    // Given
    account.givenTheStoredSessionIs('expired');

    // When
    await account.whenTheScreenLoads();

    // Then
    account
      .thenTheAccountShows(
        'expired',
        'Your session expired. Log in again to sync your progress.',
      )
      .thenTheSessionIsKept();
  });

  it.each(['logs-in', 'registers'] as const)(
    'should_close_the_form_when_the_server_accepts_it (%s)',
    async (form) => {
      // Given: the server accepts the form (the default).

      // When
      if (form === 'logs-in') await account.whenThePlayerLogsIn();
      else await account.whenThePlayerRegisters();

      // Then
      account.thenTheFormCloses();
    },
  );

  it('should_show_a_fixed_message_when_the_server_rejects_the_login', async () => {
    // Given
    account.givenTheServerRefusesTheCredentials();

    // When
    await account.whenThePlayerLogsIn();

    // Then
    account.thenTheFormShows('Invalid username or password.');
  });

  it.each([
    [
      'username',
      'no spaces',
      'synthetic-password',
      'Use only letters, digits and _.',
    ],
    ['username', 'ab', 'synthetic-password', 'Use 3 to 20 characters.'],
    ['password', 'test_player', 'short', 'Use 8 to 72 characters.'],
    [
      'password',
      'test_player',
      '🙂'.repeat(19),
      'Too long: use fewer special characters or emoji.',
    ],
  ] as const)(
    'should_mark_the_field_with_its_rule_when_the_form_breaks_it (%s %s)',
    async (field, username, password, message) => {
      // Given
      account.givenTheUsername(username).givenThePassword(password);

      // When
      await account.whenThePlayerRegisters();

      // Then
      account.thenTheFieldShows(field, message);
    },
  );

  it('should_show_the_first_broken_rule_when_a_field_breaks_several', async () => {
    // Given: too short and with a character not allowed.
    account.givenTheUsername('a!');

    // When
    await account.whenThePlayerRegisters();

    // Then
    account.thenTheFieldShows('username', 'Use 3 to 20 characters.');
  });

  it.each(FAILURES)(
    'should_show_a_generic_message_when_the_use_case_fails (%s)',
    async (failure) => {
      // Given
      account.givenTheFormRequestFails(failure);

      // When
      await account.whenThePlayerLogsIn();

      // Then
      account.thenTheFormShows(UNEXPECTED);
    },
  );

  it('should_return_to_guest_when_logging_out', async () => {
    // Given: the player's session is stored (the default).

    // When
    await account.whenThePlayerLogsOut();

    // Then
    account.thenThePlayerIsBackToGuest();
  });

  it('should_warn_before_losing_data_when_logging_out_offline_with_queued_data', async () => {
    // Given
    account.givenTheServerIsOffline().givenAQueuedScore();

    // When
    await account.whenThePlayerLogsOut();

    // Then
    account.thenThePlayerIsWarned(
      'Some of your progress or scores could not be sent. If you log out now, they will be lost.',
    );
  });

  it('should_keep_the_session_and_queued_data_when_the_first_logout_attempt_is_offline', async () => {
    // Given
    account.givenTheServerIsOffline().givenAQueuedScore();

    // When: cancelling only hides the warning, so the screen reloads.
    await account.whenThePlayerLogsOut();
    await account.whenTheScreenLoads();

    // Then
    account
      .thenTheAccountShows('logged-in', 'Logged in as test_player')
      .thenTheSessionIsKept();
    await account.thenTheQueuedScoreIsKept();
  });

  it.each(FAILURES)(
    'should_show_a_message_and_stay_logged_in_when_logging_out_fails (%s)',
    async (failure) => {
      // Given
      account.givenLoggingOutFails(failure);

      // When
      await account.whenThePlayerLogsOut();

      // Then
      account
        .thenTheLogoutFails(
          { status: 'logged-in', headline: 'Logged in as test_player' },
          UNEXPECTED,
        )
        .thenTheSessionIsKept();
    },
  );

  it('should_return_to_guest_when_the_player_confirms_the_warning', async () => {
    // Given
    account.givenTheServerIsOffline().givenAQueuedScore();

    // When
    await account.whenThePlayerLogsOut();
    await account.whenThePlayerConfirmsTheLogOut();

    // Then
    account.thenThePlayerIsBackToGuest().thenNoSessionIsKept();
  });
});

describe('AccountPresenter in another language', () => {
  let account: AccountPresenterTestAPI;

  beforeEach(() => {
    account = new AccountPresenterTestAPI();
  });

  it('should_show_the_headline_in_the_new_language_when_the_language_changes', async () => {
    // Given: the player's session is stored (the default).

    // When
    await account.whenTheScreenLoads();
    await account.whenTheLanguageChangesTo('es');
    await account.whenTheScreenLoads();

    // Then
    account.thenTheHeadlinesAre(
      'Logged in as test_player',
      'Sesión iniciada como test_player',
    );
  });

  it('should_return_the_warning_in_the_new_language_when_the_language_changes_during_logout', async () => {
    // Given
    account
      .givenTheServerIsOffline()
      .givenAQueuedScore()
      .givenTheLanguageChangesDuringTheRequestTo('es');

    // When
    await account.whenThePlayerLogsOut();

    // Then
    account.thenThePlayerIsWarned(
      'Parte de tu progreso o tus puntuaciones no se pudo enviar. Si cierras sesión ahora, se perderá.',
    );
  });

  it('should_return_the_message_in_the_new_language_when_the_language_changes_during_login', async () => {
    // Given
    account
      .givenTheFormRequestFails('returns-an-error')
      .givenTheLanguageChangesDuringTheRequestTo('es');

    // When
    await account.whenThePlayerLogsIn();

    // Then
    account.thenTheFormShows('Algo salió mal. Inténtalo de nuevo.');
  });
});
