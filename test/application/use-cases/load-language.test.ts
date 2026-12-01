import { LoadLanguageUseCase } from '@application/use-cases/load-language';
import {
  FakeDeviceLanguage,
  FakeLanguageSettingStore,
} from '@test/builders/language-test-builder';

async function languageFor(stored: string | null, phone: readonly string[]) {
  const outcome = await new LoadLanguageUseCase({
    settings: new FakeLanguageSettingStore(stored),
    device: new FakeDeviceLanguage(phone),
  }).execute();
  return outcome.isRight() ? outcome.value : null;
}

describe('LoadLanguageUseCase', () => {
  it('should_use_the_phones_language_when_it_is_supported_and_nothing_was_chosen', async () => {
    // Arrange
    const phone = ['es-VE', 'en-US'];

    // Act
    const language = await languageFor(null, phone);

    // Assert
    expect(language).toBe('es');
  });

  it('should_fall_back_to_english_when_the_phones_language_is_not_supported', async () => {
    // Arrange: Spanish is only the phone's second choice (RN-41).
    const phone = ['fr-FR', 'es-ES'];

    // Act
    const language = await languageFor(null, phone);

    // Assert
    expect(language).toBe('en');
  });

  it('should_use_the_stored_choice_when_the_player_chose_a_language', async () => {
    // Arrange
    const phone = ['es-VE'];

    // Act
    const language = await languageFor('en', phone);

    // Assert
    expect(language).toBe('en');
  });

  it('should_use_the_phones_language_when_the_stored_one_is_no_longer_supported', async () => {
    // Arrange
    const phone = ['es-VE'];

    // Act
    const language = await languageFor('pt', phone);

    // Assert
    expect(language).toBe('es');
  });
});
