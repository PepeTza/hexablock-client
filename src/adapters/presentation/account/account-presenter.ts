import type { Either } from '@application/common/either';
import type {
  Credentials,
  RegisterResult,
} from '@application/ports/auth-service';
import {
  type IAuthSessionStore,
  isSessionExpired,
} from '@application/ports/auth-session-store';
import type { IClock } from '@application/ports/logger';
import type {
  LogoutCommand,
  LogoutResult,
} from '@application/use-cases/logout';
import type { AsyncCommandService } from '@application/use-cases/use-case';
import {
  type CredentialIssue,
  type CredentialPolicy,
  DEFAULT_CREDENTIAL_POLICY,
} from '@domain/account/credential-policy';

import type {
  AccountFormFeedback,
  AccountViewModel,
  LogoutFeedback,
} from './account-view-model';

/** Dependencies of `AccountPresenter`, wired in the composition root. */
export interface AccountPresenterDependencies {
  readonly login: AsyncCommandService<Credentials, RegisterResult>;
  readonly register: AsyncCommandService<Credentials, RegisterResult>;
  readonly logout: AsyncCommandService<LogoutCommand, LogoutResult>;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly clock: IClock;
  readonly policy?: CredentialPolicy;
}

type FailureStatus = Exclude<RegisterResult['status'], 'authenticated'>;

/** Fixed messages per failure; the server's text is never shown (decision 22). */
const FAILURE_MESSAGES: Readonly<Record<FailureStatus, string>> = {
  'invalid-input': 'Check the username and password.',
  'invalid-credentials': 'Invalid username or password.',
  'username-taken': 'That username is taken. Choose another one.',
  forbidden: 'This account cannot log in here.',
  'rate-limited': 'Too many attempts. Try again in a moment.',
  unavailable:
    'Could not reach the server. Check your connection; you can keep playing as a guest.',
};

const UNEXPECTED_MESSAGE = 'Something went wrong. Try again.';

/** CU-11 A3: what the player loses by logging out now. */
const UNSENT_DATA_WARNING =
  'Some of your progress or scores could not be sent. If you log out now, they will be lost.';

function fieldMessage(
  issue: CredentialIssue,
  policy: CredentialPolicy,
): string {
  const { username, password } = policy;
  if (issue.field === 'username')
    return issue.rule === 'characters'
      ? 'Use only letters, digits and _.'
      : `Use ${username.minLength} to ${username.maxLength} characters.`;
  return issue.rule === 'byteLength'
    ? 'Too long: use fewer special characters or emoji.'
    : `Use ${password.minLength} to ${password.maxLength} characters.`;
}

/**
 * Presenter for the account screen (CU-10, CU-11): turns the session and the
 * outcomes of the account use cases into ready-to-show text, so the screen
 * holds no rules. The game never needs an account: every failure leaves the
 * player as a guest (HU30).
 */
export class AccountPresenter {
  private readonly policy: CredentialPolicy;

  constructor(private readonly deps: AccountPresenterDependencies) {
    this.policy = deps.policy ?? DEFAULT_CREDENTIAL_POLICY;
  }

  async load(): Promise<AccountViewModel> {
    const session = await this.deps.sessions.load().catch(() => null);
    if (session === null)
      return { status: 'guest', headline: 'Playing as a guest' };
    if (isSessionExpired(session, this.deps.clock.now()))
      return {
        status: 'expired',
        headline: 'Your session expired. Log in again to sync your progress.',
      };
    return {
      status: 'logged-in',
      headline: `Logged in as ${session.username}`,
    };
  }

  login(form: Credentials): Promise<AccountFormFeedback> {
    return this.submit(this.deps.login, form);
  }

  register(form: Credentials): Promise<AccountFormFeedback> {
    return this.submit(this.deps.register, form);
  }

  /** First attempt: asks for confirmation if something could not be sent. */
  logout(): Promise<LogoutFeedback> {
    return this.runLogout({ confirmDataLoss: false });
  }

  /** The player accepted the warning of CU-11 A3. */
  confirmLogout(): Promise<LogoutFeedback> {
    return this.runLogout({ confirmDataLoss: true });
  }

  /**
   * A failure keeps the player logged in (the session is cleared last): the
   * screen shows the state it reloads and a message.
   */
  private async runLogout(command: LogoutCommand): Promise<LogoutFeedback> {
    const outcome = await this.deps.logout.execute(command).catch(() => null);
    if (outcome === null || outcome.isLeft())
      return {
        status: 'failed',
        account: await this.load(),
        message: UNEXPECTED_MESSAGE,
      };
    if (outcome.value.status === 'confirmation-required')
      return { status: 'confirm', warning: UNSENT_DATA_WARNING };
    return { status: 'done', account: await this.load() };
  }

  private async submit(
    useCase: AsyncCommandService<Credentials, RegisterResult>,
    form: Credentials,
  ): Promise<AccountFormFeedback> {
    let outcome: Either<Error, RegisterResult>;
    try {
      outcome = await useCase.execute(form);
    } catch {
      return { done: false, message: UNEXPECTED_MESSAGE, fieldErrors: {} };
    }
    return outcome.fold<AccountFormFeedback>(
      () => ({ done: false, message: UNEXPECTED_MESSAGE, fieldErrors: {} }),
      (result) => this.feedback(result),
    );
  }

  private feedback(result: RegisterResult): AccountFormFeedback {
    if (result.status === 'authenticated')
      return { done: true, message: null, fieldErrors: {} };
    const fieldErrors: Partial<Record<CredentialIssue['field'], string>> = {};
    if (result.status === 'invalid-input')
      for (const issue of result.issues ?? [])
        fieldErrors[issue.field] ??= fieldMessage(issue, this.policy);
    return {
      done: false,
      message: FAILURE_MESSAGES[result.status],
      fieldErrors,
    };
  }
}
