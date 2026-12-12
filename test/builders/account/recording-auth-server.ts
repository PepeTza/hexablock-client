import type {
  Credentials,
  IAccountRegistration,
  IAuthService,
  LoginResult,
  RegisterResult,
} from '@application/ports/auth-service';

/**
 * Fake: the server's log-in and register endpoints (CU-10, CU-11). It
 * answers with the result it was given and keeps every form it received, so
 * a test can tell whether a form ever left the phone.
 */
export class RecordingAuthServer implements IAuthService, IAccountRegistration {
  private readonly forms: Credentials[] = [];

  constructor(
    private readonly loginAnswer: LoginResult,
    private readonly registerAnswer: RegisterResult,
  ) {}

  login(credentials: Credentials): Promise<LoginResult> {
    this.forms.push(credentials);
    return Promise.resolve(this.loginAnswer);
  }

  register(credentials: Credentials): Promise<RegisterResult> {
    this.forms.push(credentials);
    return Promise.resolve(this.registerAnswer);
  }

  /** Every form that reached the server, in order. */
  received(): readonly Credentials[] {
    return [...this.forms];
  }
}
