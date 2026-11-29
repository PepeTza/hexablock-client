import { Either } from '../common/either';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { AsyncCommandService } from './use-case';

/**
 * CU-11 log out: deletes the stored session, so the app goes back to guest
 * mode. Sending what is queued and deleting the account's local progress
 * first (RN-42) are added with the sync queue (#74).
 */
export class LogoutUseCase implements AsyncCommandService<void> {
  constructor(private readonly sessions: IAuthSessionStore) {}

  async execute(): Promise<Either<Error, void>> {
    await this.sessions.clear();
    return Either.right(undefined);
  }
}
