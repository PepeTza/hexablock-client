/**
 * Port (DIP): the languages the phone's user prefers, most preferred first,
 * as BCP 47 tags or language codes (RN-41). Read from the operating system
 * in the app; fixed in tests.
 */
export interface IDeviceLanguage {
  preferredLanguages(): readonly string[];
}
