import type {
  Credentials,
  IAccountRegistration,
  IAuthService,
  ISessionRenewal,
  LoginResult,
  RegisterResult,
  RenewSessionResult,
} from '@application/ports/auth-service';

/**
 * Fake: the server's log-in, register and refresh endpoints (CU-10, CU-11).
 * It answers with the result it was given and keeps every form it received,
 * so a test can tell whether a form ever left the phone.
 */
export class RecordingAuthServer
  implements IAuthService, IAccountRegistration, ISessionRenewal
{
  private readonly forms: Credentials[] = [];

  constructor(
    private readonly loginAnswer: LoginResult,
    private readonly registerAnswer: RegisterResult,
    private readonly renewAnswer: RenewSessionResult = {
      status: 'unavailable',
    },
  ) {}

  login(credentials: Credentials): Promise<LoginResult> {
    this.forms.push(credentials);
    return Promise.resolve(this.loginAnswer);
  }

  register(credentials: Credentials): Promise<RegisterResult> {
    this.forms.push(credentials);
    return Promise.resolve(this.registerAnswer);
  }

  renew(): Promise<RenewSessionResult> {
    return Promise.resolve(this.renewAnswer);
  }

  /** Every form that reached the server, in order. */
  received(): readonly Credentials[] {
    return [...this.forms];
  }
}
