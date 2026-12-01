import { FALLBACK_LANGUAGE, type Language } from '@domain/settings/language';

import { CATALOGS } from './catalogs';
import type { Messages } from './messages';

/**
 * What presenters read their texts from: the catalog of the current language
 * at the moment they build a view model, so a view model built after a
 * language change is already in the new language (HU06).
 */
export interface ITextSource {
  /** The language the texts are in now. */
  readonly language: Language;
  messages(): Messages;
}

/**
 * Observer: holds the current language for the presenters and tells the UI
 * when it changes, so every screen redraws in the new language without
 * restarting (CU-09 step 4). The composition root moves it to the language
 * the use cases decide; it holds no rule of its own.
 */
export class LanguageTexts implements ITextSource {
  private listeners: readonly ((language: Language) => void)[] = [];

  constructor(private current: Language = FALLBACK_LANGUAGE) {}

  get language(): Language {
    return this.current;
  }

  messages(): Messages {
    return CATALOGS[this.current];
  }

  /** Switches the texts and notifies every subscriber. */
  use(language: Language): void {
    if (language === this.current) return;
    this.current = language;
    for (const listener of this.listeners) listener(language);
  }

  /** Returns a function that stops the notifications. */
  subscribe(listener: (language: Language) => void): () => void {
    this.listeners = [...this.listeners, listener];
    return () => {
      this.listeners = this.listeners.filter((each) => each !== listener);
    };
  }
}
