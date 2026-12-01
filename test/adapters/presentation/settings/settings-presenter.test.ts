import { SettingsPresenter } from '@adapters/presentation/settings/settings-presenter';
import { Either } from '@application/common/either';
import type { Language } from '@domain/settings/language';
import { ChangeLanguageUseCase } from '@application/use-cases/change-language';
import { FakeEventBus } from '@test/builders/auth-test-builder';
import {
  FakeLanguageSettingStore,
  spanishTexts,
} from '@test/builders/language-test-builder';

describe('SettingsPresenter', () => {
  it('should_list_every_language_by_its_own_name_and_mark_the_current_one_when_loading', () => {
    // Arrange
    const texts = spanishTexts();
    const presenter = new SettingsPresenter({
      changeLanguage: new ChangeLanguageUseCase({
        settings: new FakeLanguageSettingStore(),
        events: new FakeEventBus(),
      }),
      texts,
    });

    // Act
    const viewModel = presenter.load();

    // Assert
    expect(viewModel).toEqual({
      languageTitle: 'Idioma',
      languages: [
        { language: 'es', label: 'Español', selected: true },
        { language: 'en', label: 'English', selected: false },
      ],
    });
  });

  it('should_show_a_message_in_the_current_language_when_the_change_fails', async () => {
    // Arrange
    const presenter = new SettingsPresenter({
      changeLanguage: {
        execute: () =>
          Promise.resolve(Either.left<Error, Language>(new Error('disk'))),
      },
      texts: spanishTexts(),
    });

    // Act
    const message = await presenter.changeLanguage('en');

    // Assert
    expect(message).toBe('No se pudo guardar el idioma. Inténtalo de nuevo.');
  });
});
