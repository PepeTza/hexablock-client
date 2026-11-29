import type { IIdGenerator } from '@application/ports/id-generator';
import * as Crypto from 'expo-crypto';

/**
 * Adapter: random UUIDs (v4) from the system's secure random generator
 * through `expo-crypto`, so ids of different players never collide (the API
 * rejects a `sessionId` already sent by another player).
 */
export class ExpoCryptoIdGenerator implements IIdGenerator {
  next(): string {
    return Crypto.randomUUID();
  }
}
