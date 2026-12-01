import { getLocales } from 'expo-localization';

import type { IDeviceLanguage } from '@application/ports/device-language';

/**
 * Adapter: the phone's preferred languages from `expo-localization` (RN-41,
 * decision 16 of the plan). Source: Expo, "Localization"
 * (https://docs.expo.dev/versions/latest/sdk/localization/).
 */
export class ExpoDeviceLanguage implements IDeviceLanguage {
  preferredLanguages(): readonly string[] {
    return getLocales().map((locale) => locale.languageTag);
  }
}
