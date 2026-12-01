import { isSupportedLanguage, type Language } from '@domain/settings/language';
import type { LanguageChanged } from '@domain/settings/settings-events';

import { Either } from '../common/either';
import type { IEventBus } from '../ports/event-bus';
import type { ILanguageSettingStore } from '../ports/language-setting-store';
import type { AsyncCommandService } from './use-case';

/** The language the player picked in settings. */
export interface ChangeLanguageCommand {
  readonly language: string;
}

/** The chosen language is not one the app can show (CU-09 step 2). */
export class UnsupportedLanguageError extends Error {
  constructor(readonly language: string) {
    super(`Unsupported language: ${language}`);
  }
}

/** Ports injected into `ChangeLanguageUseCase` (DIP). */
export interface ChangeLanguageDeps {
  readonly settings: Pick<ILanguageSettingStore, 'save'>;
  readonly events: IEventBus;
}

/**
 * CU-09 change settings, for the language (HU06): checks the language is
 * supported, saves it on the phone (it is not synced, RN-41) and publishes
 * `LanguageChanged` (Observer), so every text switches without restarting.
 */
export class ChangeLanguageUseCase implements AsyncCommandService<
  ChangeLanguageCommand,
  Language
> {
  constructor(private readonly deps: ChangeLanguageDeps) {}

  async execute({
    language,
  }: ChangeLanguageCommand): Promise<Either<Error, Language>> {
    if (!isSupportedLanguage(language))
      return Either.left(new UnsupportedLanguageError(language));
    await this.deps.settings.save(language);
    const changed: LanguageChanged = { type: 'LanguageChanged', language };
    this.deps.events.publish(changed);
    return Either.right(language);
  }
}
