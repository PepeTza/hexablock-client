/**
 * The languages the app can show (RF-19). Data, not scattered checks: a third
 * language is one more entry here, and the compiler then asks for its text
 * catalog (`CATALOGS` in the presentation layer).
 */
export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** The language used when the phone's is not supported (RN-41). */
export const FALLBACK_LANGUAGE: Language = 'en';

export function isSupportedLanguage(value: unknown): value is Language {
  return SUPPORTED_LANGUAGES.some((language) => language === value);
}

/**
 * RN-41: the initial language is the phone's if the app supports it,
 * otherwise the fallback. The phone's language is the first of its
 * preferred ones, given as a BCP 47 tag (`es-VE`) or a bare code (`es`).
 */
export function initialLanguage(phoneLanguages: readonly string[]): Language {
  const code = phoneLanguages[0]?.split(/[-_]/u)[0]?.toLowerCase();
  return isSupportedLanguage(code) ? code : FALLBACK_LANGUAGE;
}
