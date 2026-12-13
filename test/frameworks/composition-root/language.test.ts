import { AppLanguageTestAPI } from '@test/builders/app-wiring/app-language-test-api';

describe('the language of the composition root', () => {
  let language: AppLanguageTestAPI;

  beforeEach(() => {
    language = new AppLanguageTestAPI();
  });

  afterEach(() => {
    language.close();
  });

  it('should_start_in_the_phones_language_when_the_player_never_chose_one', async () => {
    // Given
    language.givenAPhoneInLanguage('es-VE');

    // When
    await language.whenTheAppLoadsTheLanguage();

    // Then
    language.thenTheMenuIsInSpanish();
  });

  it('should_switch_the_menu_and_tell_the_screens_when_the_player_picks_another_language', async () => {
    // Given
    language.givenAPhoneInLanguage('es-VE');

    // When
    await language.whenThePlayerPicks('en');

    // Then
    language.thenTheMenuIsInEnglish().thenTheScreensWereToldToRedrawIn('en');
  });
});
