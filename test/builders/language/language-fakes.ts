import type { IDeviceLanguage } from '@application/ports/device-language';
import type { ILanguageSettingStore } from '@application/ports/language-setting-store';
import type { Language } from '@domain/settings/language';

/** Fake: a phone whose preferred languages are fixed, most preferred first. */
export class FixedDeviceLanguage implements IDeviceLanguage {
  constructor(private readonly languages: readonly string[]) {}

  preferredLanguages(): readonly string[] {
    return this.languages;
  }
}

/**
 * Fake: the language stored on the phone, kept in memory as any string a
 * past version may have saved.
 */
export class InMemoryLanguageSettingStore implements ILanguageSettingStore {
  constructor(private language: string | null) {}

  load(): Promise<string | null> {
    return Promise.resolve(this.language);
  }

  save(language: Language): Promise<void> {
    this.language = language;
    return Promise.resolve();
  }

  stored(): string | null {
    return this.language;
  }
}
