import { ChangeLanguageUseCase } from '@application/use-cases/change-language';
import { FakeEventBus } from '@test/builders/auth-test-builder';
import { FakeLanguageSettingStore } from '@test/builders/language-test-builder';

describe('ChangeLanguageUseCase', () => {
  it('should_save_and_announce_the_language_when_it_is_supported', async () => {
    // Arrange
    const settings = new FakeLanguageSettingStore('en');
    const events = new FakeEventBus();

    // Act
    const outcome = await new ChangeLanguageUseCase({
      settings,
      events,
    }).execute({ language: 'es' });

    // Assert
    expect(outcome.isRight() && outcome.value).toBe('es');
    expect(settings.stored).toBe('es');
    expect(events.published).toEqual([
      { type: 'LanguageChanged', language: 'es' },
    ]);
  });

  it('should_keep_the_setting_and_announce_nothing_when_the_language_is_unsupported', async () => {
    // Arrange
    const settings = new FakeLanguageSettingStore('en');
    const events = new FakeEventBus();

    // Act
    const outcome = await new ChangeLanguageUseCase({
      settings,
      events,
    }).execute({ language: 'pt' });

    // Assert
    expect(outcome.isLeft()).toBe(true);
    expect(settings.stored).toBe('en');
    expect(events.published).toEqual([]);
  });
});
