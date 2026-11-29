import {
  checkCredentials,
  type CredentialPolicy,
  DEFAULT_CREDENTIAL_POLICY,
} from '@domain/account/credential-policy';
import type { SessionStarted } from '@domain/account/account-events';

import { Either } from '../common/either';
import type {
  AuthRole,
  Credentials,
  IAuthService,
  LoginResult,
} from '../ports/auth-service';
import type { IAuthSessionStore } from '../ports/auth-session-store';
import type { IEventBus } from '../ports/event-bus';
import type { AsyncCommandService } from './use-case';

/**
 * CU-11 log in: checks the format locally, asks the API, accepts the session
 * only if its role is one of `allowedRoles`, stores it and publishes
 * `SessionStarted` (Observer). The admin panel allows `['admin']`; the app
 * allows every role, because player endpoints accept any valid token. A new
 * role is one more entry in the list.
 */
export class LoginUseCase implements AsyncCommandService<
  Credentials,
  LoginResult
> {
  constructor(
    private readonly auth: IAuthService,
    private readonly allowedRoles: readonly AuthRole[],
    private readonly sessions: IAuthSessionStore,
    private readonly events: IEventBus,
    private readonly policy: CredentialPolicy = DEFAULT_CREDENTIAL_POLICY,
  ) {}

  async execute(credentials: Credentials): Promise<Either<Error, LoginResult>> {
    const issues = checkCredentials(
      credentials.username,
      credentials.password,
      this.policy,
    );
    if (issues.length > 0)
      return Either.right({ status: 'invalid-input', issues });

    const result = await this.auth.login(credentials);
    if (result.status !== 'authenticated') return Either.right(result);
    if (!this.allowedRoles.includes(result.session.role))
      return Either.right({ status: 'forbidden' });

    await this.sessions.save(result.session);
    const started: SessionStarted = {
      type: 'SessionStarted',
      userId: result.session.userId,
    };
    this.events.publish(started);
    return Either.right(result);
  }
}
