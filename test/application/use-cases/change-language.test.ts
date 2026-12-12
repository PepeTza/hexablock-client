import { ChangeLanguageTestAPI } from '@test/builders/language/language-test-api';

describe('ChangeLanguageUseCase', () => {
  let api: ChangeLanguageTestAPI;

  beforeEach(() => {
    api = new ChangeLanguageTestAPI();
  });

  it('should_save_and_announce_the_language_when_it_is_supported', async () => {
    // Given (CU-09 step 3)
    api.givenTheGameIsInEnglish();

    // When
    await api.whenThePlayerChooses('es');

    // Then
    api.thenTheLanguageIsSavedAndAnnounced('es');
  });

  it('should_keep_the_setting_and_announce_nothing_when_the_language_is_unsupported', async () => {
    // Given
    api.givenTheGameIsInEnglish();

    // When
    await api.whenThePlayerChooses('pt');

    // Then
    api.thenTheLanguageIsRefusedAsUnsupported().thenTheGameStaysInEnglish();
  });
});
