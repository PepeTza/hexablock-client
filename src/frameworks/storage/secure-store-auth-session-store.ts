import type { AuthSession } from '@application/ports/auth-service';
import {
  type IAuthSessionStore,
  isSessionExpired,
} from '@application/ports/auth-session-store';
import type { IClock } from '@application/ports/logger';
import type { ISessionProvider } from '@application/ports/session-provider';
import { isRecord } from '@domain/engine/guards/type-guards';

import { platformKeyValueStorage } from './platform-key-value-storage';

/** The part of `expo-secure-store` this adapter uses, injectable in tests. */
export interface SecureKeyValueStorage {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const SESSION_KEY = 'hexablock.auth-session';

function readSession(raw: string): AuthSession | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const { userId, accessToken, username, role, expiresAt } = data;
  if (
    typeof userId !== 'string' ||
    typeof accessToken !== 'string' ||
    typeof username !== 'string' ||
    typeof expiresAt !== 'number' ||
    (role !== 'admin' && role !== 'player')
  )
    return null;
  return { userId, accessToken, username, role, expiresAt };
}

/**
 * Adapter: keeps the account session in the platform's key-value storage
 * (`expo-secure-store` on Android, `localStorage` on the web), so it survives
 * closing the app
 * (CU-10 step 6). It also answers `ISessionProvider` (ISP: two small ports,
 * one class): an expired session is no session (CU-11 A5).
 */
export class SecureStoreAuthSessionStore
  implements IAuthSessionStore, ISessionProvider
{
  constructor(
    private readonly clock: IClock,
    private readonly storage: SecureKeyValueStorage = platformKeyValueStorage,
  ) {}

  async load(): Promise<AuthSession | null> {
    const raw = await this.storage.getItemAsync(SESSION_KEY);
    return raw === null ? null : readSession(raw);
  }

  async loadActive(): Promise<AuthSession | null> {
    const session = await this.load();
    return session !== null && !isSessionExpired(session, this.clock.now())
      ? session
      : null;
  }

  save(session: AuthSession): Promise<void> {
    return this.storage.setItemAsync(SESSION_KEY, JSON.stringify(session));
  }

  clear(): Promise<void> {
    return this.storage.deleteItemAsync(SESSION_KEY);
  }

  async hasActiveSession(): Promise<boolean> {
    return (await this.loadActive()) !== null;
  }
}
