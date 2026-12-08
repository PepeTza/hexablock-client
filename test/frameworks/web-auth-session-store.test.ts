import { WebAuthSessionTestAPI } from '@test/builders/auth-session/web-auth-session-test-api';

describe('Account session in the web build', () => {
  it('should_load_the_saved_session_when_the_page_is_reloaded', async () => {
    const api = new WebAuthSessionTestAPI().givenAPlayerLoggedIn();

    await api.whenThePageIsReloaded();

    api.thenTheyAreStillLoggedIn();
  });

  it('should_load_no_session_when_the_player_logged_out', async () => {
    const api = new WebAuthSessionTestAPI()
      .givenAPlayerLoggedIn()
      .givenTheyLoggedOut();

    await api.whenThePageIsReloaded();

    api.thenThereIsNoSession();
  });
});
