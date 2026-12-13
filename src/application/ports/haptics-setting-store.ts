/**
 * Port (DIP): stores the device's placement vibration preference (CU-09, RN-41).
 * Kept apart from language and audio stores (ISP), backed by the shared
 * settings table.
 */
export interface IHapticsSettingStore {
  load(): Promise<boolean | null>;
  save(enabled: boolean): Promise<void>;
}
