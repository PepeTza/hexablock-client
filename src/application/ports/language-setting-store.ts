import type { Language } from '@domain/settings/language';

/**
 * Port (DIP): keeps the language the player chose on the phone (CU-09 step
 * 3). It belongs to the device and is never synced with the account (RN-41).
 */
export interface ILanguageSettingStore {
  /** The stored value as it was saved, or `null` when nothing was chosen yet. */
  load(): Promise<string | null>;
  save(language: Language): Promise<void>;
}
