import type { Either } from '@application/common/either';
import type { ChangeLanguageCommand } from '@application/use-cases/change-language';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import { type Language, SUPPORTED_LANGUAGES } from '@domain/settings/language';

import { LANGUAGE_NAMES } from '../i18n/catalogs';
import type { ITextSource } from '../i18n/text-source';

/** One language the player can pick. */
export interface LanguageOption {
  readonly language: Language;
  /** The language's name in that language (`Español`, `English`). */
  readonly label: string;
  readonly selected: boolean;
}

/** What the settings screen shows. */
export interface SettingsViewModel {
  readonly languageTitle: string;
  readonly languages: readonly LanguageOption[];
}

/** Dependencies of `SettingsPresenter`, wired in the composition root. */
export interface SettingsPresenterDependencies {
  readonly changeLanguage: AsyncCommandService<ChangeLanguageCommand, Language>;
  readonly texts: ITextSource;
}

/**
 * Presenter for the settings screen (CU-09, HU06): lists the supported
 * languages, marking the current one, and forwards the player's choice to
 * `ChangeLanguageUseCase`. The texts switch through `LanguageChanged`, not
 * through this presenter.
 */
export class SettingsPresenter {
  constructor(private readonly deps: SettingsPresenterDependencies) {}

  load(): SettingsViewModel {
    const current = this.deps.texts.language;
    return {
      languageTitle: this.deps.texts.messages().settings.language,
      languages: SUPPORTED_LANGUAGES.map((language) => ({
        language,
        label: LANGUAGE_NAMES[language],
        selected: language === current,
      })),
    };
  }

  /** `null` when it changed; otherwise the message to show. */
  async changeLanguage(language: Language): Promise<string | null> {
    const outcome: Either<Error, Language> | null =
      await this.deps.changeLanguage.execute({ language }).catch(() => null);
    return outcome !== null && outcome.isRight()
      ? null
      : this.deps.texts.messages().settings.languageSaveFailed;
  }
}
