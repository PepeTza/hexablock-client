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
import type { Messages } from '../i18n/messages';
import type { ITextSource } from '../i18n/text-source';

/** Dependencies of `AccountPresenter`, wired in the composition root. */
export interface AccountPresenterDependencies {
  readonly login: AsyncCommandService<Credentials, RegisterResult>;
  readonly register: AsyncCommandService<Credentials, RegisterResult>;
  readonly logout: AsyncCommandService<LogoutCommand, LogoutResult>;
  readonly sessions: Pick<IAuthSessionStore, 'load'>;
  readonly clock: IClock;
  readonly texts: ITextSource;
  readonly policy?: CredentialPolicy;
}

type FailureStatus = Exclude<RegisterResult['status'], 'authenticated'>;

/** Fixed messages per failure; the server's text is never shown (decision 22). */
function failureMessage(
  status: FailureStatus,
  text: Messages['account'],
): string {
  const messages: Readonly<Record<FailureStatus, string>> = {
    'invalid-input': text.invalidInput,
    'invalid-credentials': text.invalidCredentials,
    'username-taken': text.usernameTaken,
    forbidden: text.forbidden,
    'rate-limited': text.rateLimited,
    unavailable: text.unavailable,
  };
  return messages[status];
}

function fieldMessage(
  issue: CredentialIssue,
  policy: CredentialPolicy,
  text: Messages['account'],
): string {
  const { username, password } = policy;
  if (issue.field === 'username')
    return issue.rule === 'characters'
      ? text.usernameCharacters
      : text.usernameLength(username.minLength, username.maxLength);
  return issue.rule === 'byteLength'
    ? text.passwordTooLong
    : text.passwordLength(password.minLength, password.maxLength);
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
    const text = this.deps.texts.messages().account;
    const session = await this.deps.sessions.load().catch(() => null);
    if (session === null) return { status: 'guest', headline: text.guest };
    if (isSessionExpired(session, this.deps.clock.now()))
      return { status: 'expired', headline: text.expired };
    return { status: 'logged-in', headline: text.loggedIn(session.username) };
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
    // Read after the request: the player may change the language meanwhile.
    const messages = this.deps.texts.messages();
    if (outcome === null || outcome.isLeft())
      return {
        status: 'failed',
        account: await this.load(),
        message: messages.common.unexpected,
      };
    if (outcome.value.status === 'confirmation-required')
      // CU-11 A3: what the player loses by logging out now.
      return { status: 'confirm', warning: messages.account.unsentDataWarning };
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
      return this.unexpected();
    }
    return outcome.fold<AccountFormFeedback>(
      () => this.unexpected(),
      (result) => this.feedback(result),
    );
  }

  /** Read when the request ends, in the language chosen at that moment. */
  private unexpected(): AccountFormFeedback {
    const message = this.deps.texts.messages().common.unexpected;
    return { done: false, message, fieldErrors: {} };
  }

  private feedback(result: RegisterResult): AccountFormFeedback {
    if (result.status === 'authenticated')
      return { done: true, message: null, fieldErrors: {} };
    const text = this.deps.texts.messages().account;
    const fieldErrors: Partial<Record<CredentialIssue['field'], string>> = {};
    if (result.status === 'invalid-input')
      for (const issue of result.issues ?? [])
        fieldErrors[issue.field] ??= fieldMessage(issue, this.policy, text);
    return {
      done: false,
      message: failureMessage(result.status, text),
      fieldErrors,
    };
  }
}
