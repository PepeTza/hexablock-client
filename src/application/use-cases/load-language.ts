import {
  initialLanguage,
  isSupportedLanguage,
  type Language,
} from '@domain/settings/language';

import { Either } from '../common/either';
import type { IDeviceLanguage } from '../ports/device-language';
import type { ILanguageSettingStore } from '../ports/language-setting-store';
import type { AsyncCommandService } from './use-case';

/** Ports injected into `LoadLanguageUseCase` (DIP). */
export interface LoadLanguageDeps {
  readonly settings: Pick<ILanguageSettingStore, 'load'>;
  readonly device: IDeviceLanguage;
}

/**
 * CU-09 A1, when the app opens: the language the player chose, or on the
 * first launch the phone's language if the app supports it, otherwise the
 * fallback (RN-41). A stored value the app no longer supports counts as no
 * choice, so removing a language never leaves the app without text.
 */
export class LoadLanguageUseCase implements AsyncCommandService<
  void,
  Language
> {
  constructor(private readonly deps: LoadLanguageDeps) {}

  async execute(): Promise<Either<Error, Language>> {
    const stored = await this.deps.settings.load();
    return Either.right(
      isSupportedLanguage(stored)
        ? stored
        : initialLanguage(this.deps.device.preferredLanguages()),
    );
  }
}
