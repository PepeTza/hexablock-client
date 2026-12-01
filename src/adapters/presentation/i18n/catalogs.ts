import type { Language } from '@domain/settings/language';

import type { Messages } from './messages';
import { ENGLISH } from './messages-en';
import { SPANISH } from './messages-es';

/**
 * One catalog per supported language. Typed by `Language`, so adding a
 * language to `SUPPORTED_LANGUAGES` does not compile until its catalog
 * exists here (design for change).
 */
export const CATALOGS: Readonly<Record<Language, Messages>> = {
  en: ENGLISH,
  es: SPANISH,
};

/**
 * Each language's name written in that language, so a player who cannot read
 * the current one still finds theirs.
 */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  en: 'English',
  es: 'Español',
};
