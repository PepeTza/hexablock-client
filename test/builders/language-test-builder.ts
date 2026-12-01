import { LanguageTexts } from '@adapters/presentation/i18n/text-source';
import type { IDeviceLanguage } from '@application/ports/device-language';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import type { Language } from '@domain/settings/language';

/** Object Mother / Test Doubles for the language setting (CU-09, RN-41, HU06). */

/** The texts in English, the language the presenter tests assert on. */
export function englishTexts(): LanguageTexts {
  return new LanguageTexts('en');
}

export function spanishTexts(): LanguageTexts {
  return new LanguageTexts('es');
}

/** A phone whose preferred languages are `languages`, most preferred first. */
export class FakeDeviceLanguage implements IDeviceLanguage {
  constructor(private readonly languages: readonly string[] = ['en-US']) {}

  preferredLanguages(): readonly string[] {
    return this.languages;
  }
}

/** Keeps the stored value in memory, as any string a past version saved. */
export class FakeLanguageSettingStore implements ILanguageSettingStore {
  constructor(public stored: string | null = null) {}

  load(): Promise<string | null> {
    return Promise.resolve(this.stored);
  }

  save(language: Language): Promise<void> {
    this.stored = language;
    return Promise.resolve();
  }
}
