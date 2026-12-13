import type { IDeviceLanguage } from '@application/ports/device-language';

/** Object Mother / Test Doubles for the language setting (CU-09, RN-41, HU06). */

/** A phone whose preferred languages are `languages`, most preferred first. */
export class FakeDeviceLanguage implements IDeviceLanguage {
  constructor(private readonly languages: readonly string[] = ['en-US']) {}

  preferredLanguages(): readonly string[] {
    return this.languages;
  }
}
