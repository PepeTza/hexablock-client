import { LoadLanguageTestAPI } from '@test/builders/language/language-test-api';

describe('LoadLanguageUseCase', () => {
  let api: LoadLanguageTestAPI;

  beforeEach(() => {
    api = new LoadLanguageTestAPI();
  });

  it('should_use_the_phones_language_when_it_is_supported_and_nothing_was_chosen', async () => {
    // Given (RN-41)
    api.givenThePhoneLanguages('es-VE', 'en-US').givenNothingWasChosen();

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenTheLanguageIs('es');
  });

  it('should_fall_back_to_english_when_the_phones_language_is_not_supported', async () => {
    // Given: Spanish is only the phone's second choice.
    api.givenThePhoneLanguages('fr-FR', 'es-ES').givenNothingWasChosen();

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenTheLanguageIs('en');
  });

  it('should_use_the_stored_choice_when_the_player_chose_a_language', async () => {
    // Given
    api.givenThePhoneLanguages('en-US').givenTheStoredLanguage('es');

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenTheLanguageIs('es');
  });

  it('should_use_the_phones_language_when_the_stored_one_is_no_longer_supported', async () => {
    // Given
    api.givenThePhoneLanguages('es-VE').givenTheStoredLanguage('pt');

    // When
    await api.whenTheLanguageIsLoaded();

    // Then
    api.thenTheLanguageIs('es');
  });
});
