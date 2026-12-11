import * as SecureStore from 'expo-secure-store';

import type { SecureKeyValueStorage } from './secure-store-auth-session-store';

/**
 * Where the account session is kept on Android: `expo-secure-store`, backed
 * by the Android Keystore. The web build uses platform-key-value-storage.web.ts.
 */
export const platformKeyValueStorage: SecureKeyValueStorage = SecureStore;
