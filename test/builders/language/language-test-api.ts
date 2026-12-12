import type { Either } from '@application/common/either';
import {
  ChangeLanguageUseCase,
  UnsupportedLanguageError,
} from '@application/use-cases/change-language';
import { LoadLanguageUseCase } from '@application/use-cases/load-language';
import type { Language } from '@domain/settings/language';

import { RecordingEventBus } from '../fakes/recording-event-bus';
import {
  FixedDeviceLanguage,
  InMemoryLanguageSettingStore,
} from './language-fakes';

/**
 * Testing API: the language the app starts in (CU-09, RN-41, HU06). `given`
 * records the phone's languages and what the player stored; `when` loads
 * the language with `LoadLanguageUseCase`; `then` checks the language.
 */
export class LoadLanguageTestAPI {
  private phone: readonly string[] = ['en-US'];
  private stored: string | null = null;
  private outcome: Either<Error, Language> | undefined;

  givenThePhoneLanguages(...languages: string[]): this {
    this.phone = languages;
    return this;
  }

  /** Names the starting condition: the player never chose a language. */
  givenNothingWasChosen(): this {
    return this;
  }

  /** Any string a past version may have stored, supported or not. */
  givenTheStoredLanguage(language: string): this {
    this.stored = language;
    return this;
  }

  async whenTheLanguageIsLoaded(): Promise<this> {
    this.outcome = await new LoadLanguageUseCase({
      settings: new InMemoryLanguageSettingStore(this.stored),
      device: new FixedDeviceLanguage(this.phone),
    }).execute();
    return this;
  }

  thenTheLanguageIs(language: Language): this {
    if (this.outcome === undefined) {
      throw new Error('LoadLanguageTestAPI: call whenTheLanguageIsLoaded()');
    }
    expect(this.outcome.fold(String, (loaded) => loaded)).toBe(language);
    return this;
  }
}

/**
 * Testing API: the player changes the language (CU-09 step 3). Every
 * scenario starts with English stored. `when` sends the choice to
 * `ChangeLanguageUseCase` with the store and event bus fakes; `then` checks
 * what is stored and announced, and the refusal.
 */
export class ChangeLanguageTestAPI {
  private readonly settings = new InMemoryLanguageSettingStore('en');
  private readonly events = new RecordingEventBus();
  private outcome: Either<Error, Language> | undefined;

  /** Names the starting condition: the game is in English. */
  givenTheGameIsInEnglish(): this {
    return this;
  }

  async whenThePlayerChooses(language: string): Promise<this> {
    this.outcome = await new ChangeLanguageUseCase({
      settings: this.settings,
      events: this.events,
    }).execute({ language });
    return this;
  }

  thenTheLanguageIsSavedAndAnnounced(language: Language): this {
    expect(this.theOutcome().fold(String, (saved) => saved)).toBe(language);
    expect(this.settings.stored()).toBe(language);
    expect(this.events.events()).toEqual([
      { type: 'LanguageChanged', language },
    ]);
    return this;
  }

  thenTheLanguageIsRefusedAsUnsupported(): this {
    const error = this.theOutcome().fold(
      (refusal) => refusal,
      () => null,
    );
    expect(error).toBeInstanceOf(UnsupportedLanguageError);
    return this;
  }

  thenTheGameStaysInEnglish(): this {
    this.theOutcome();
    expect(this.settings.stored()).toBe('en');
    expect(this.events.events()).toEqual([]);
    return this;
  }

  private theOutcome(): Either<Error, Language> {
    if (this.outcome === undefined) {
      throw new Error('ChangeLanguageTestAPI: call whenThePlayerChooses()');
    }
    return this.outcome;
  }
}
