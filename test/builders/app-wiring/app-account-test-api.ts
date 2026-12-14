import { SqlitePendingProgressSyncStore } from '@adapters/persistence/sqlite-pending-progress-sync-store';
import { SqlitePendingScoreStore } from '@adapters/persistence/sqlite-pending-score-store';
import { SqliteProgressRepository } from '@adapters/persistence/sqlite-progress-repository';
import { SqliteSchema } from '@adapters/persistence/sqlite-schema';
import type { AuthSession, Credentials } from '@application/ports/auth-service';
import type { PendingScore } from '@application/ports/pending-score-store';
import type { GameId, PlayerProgress } from '@domain/progress/player-progress';

import { AuthSessionMother, NOW } from '../auth-session/auth-session-mother';
import { InMemoryAuthSessionStore } from '../fakes/in-memory-auth-session-store';
import { AppTestAPI } from './app-test-api';

/** The form the player fills in to log in. */
export const CREDENTIALS: Credentials = {
  username: AuthSessionMother.aPlayer().username,
  password: 'synthetic-password',
};

/**
 * Shared part of the Testing APIs of an account in the app: the player the
 * servers know, the session the phone keeps and the progress it saved. The
 * session store reads the time as `NOW`, the moment the whole app lives at,
 * so the session never expires under a test.
 */
export abstract class AppAccountTestAPI extends AppTestAPI {
  protected readonly player: AuthSession = AuthSessionMother.aPlayer();

  /** The phone's session store: with the player logged in, or with nobody. */
  protected sessionsOf(session: AuthSession | null): InMemoryAuthSessionStore {
    return new InMemoryAuthSessionStore(session, () => NOW);
  }

  /** `progress` saved on the phone, and queued to be sent to the player's account. */
  protected async saveAndQueueOnThePhone(
    progress: PlayerProgress,
  ): Promise<void> {
    const schema = new SqliteSchema(this.database);
    await new SqliteProgressRepository(schema).save(progress);
    await new SqlitePendingProgressSyncStore(schema).add({
      userId: this.player.userId,
      gameId: progress.gameId,
    });
  }

  /** A finished game's score left in the local outbox from an earlier launch. */
  protected async queueScoreOnThePhone(score: PendingScore): Promise<void> {
    await new SqlitePendingScoreStore(new SqliteSchema(this.database)).add(
      score,
    );
  }

  /** The progress of `gameId` the phone has saved, or `null`. */
  protected savedOnThePhone(gameId: GameId): Promise<PlayerProgress | null> {
    return new SqliteProgressRepository(
      new SqliteSchema(this.database),
    ).findByGame(gameId);
  }
}
