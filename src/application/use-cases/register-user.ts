import {
  checkCredentials,
  type CredentialPolicy,
  DEFAULT_CREDENTIAL_POLICY,
} from '@domain/account/credential-policy';
import type { SessionStarted } from '@domain/account/account-events';

import { Either } from '../common/either';
import type {
  Credentials,
  IAccountRegistration,
  RegisterResult,
} from '../ports/auth-service';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { IEventBus } from '../ports/event-bus';
import type { AsyncCommandService } from './use-case';

/**
 * CU-10 register: checks the format locally (step 1), creates the account
 * through the API, stores the returned session (step 6) and publishes
 * `SessionStarted` (step 8, Observer). Uploading the
 * guest's progress (step 7) belongs to the sync of #74.
 */
export class RegisterUserUseCase implements AsyncCommandService<
  Credentials,
  RegisterResult
> {
  constructor(
    private readonly accounts: IAccountRegistration,
    private readonly sessions: IAuthSessionStore,
    private readonly events: IEventBus,
    private readonly policy: CredentialPolicy = DEFAULT_CREDENTIAL_POLICY,
  ) {}

  async execute(
    credentials: Credentials,
  ): Promise<Either<Error, RegisterResult>> {
    const issues = checkCredentials(
      credentials.username,
      credentials.password,
      this.policy,
    );
    if (issues.length > 0)
      return Either.right({ status: 'invalid-input', issues });

    const result = await this.accounts.register(credentials);
    if (result.status === 'authenticated') {
      await this.sessions.save(result.session);
      const started: SessionStarted = {
        type: 'SessionStarted',
        userId: result.session.userId,
      };
      this.events.publish(started);
    }
    return Either.right(result);
  }
}
