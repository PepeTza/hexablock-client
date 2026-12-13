import type {
  AuthSession,
  Credentials,
  IAccountRegistration,
  IAuthService,
  ISessionRenewal,
  LoginResult,
  RegisterResult,
  RenewSessionResult,
} from '@application/ports/auth-service';
import type { IClock } from '@application/ports/logger';
import { isRecord } from '@domain/engine/guards/type-guards';

/**
 * Reads the `{ accessToken, expiresAt, user }` body of register and login.
 * A token that has already expired is no session.
 */
function readSession(data: unknown, now: number): AuthSession | null {
  if (!isRecord(data) || !isRecord(data.user)) return null;
  const { accessToken, expiresAt, user } = data;
  const { id, username, role } = user;
  const expiry = typeof expiresAt === 'string' ? Date.parse(expiresAt) : NaN;
  if (
    typeof accessToken !== 'string' ||
    typeof id !== 'string' ||
    typeof username !== 'string' ||
    !(expiry > now) ||
    (role !== 'admin' && role !== 'player')
  )
    return null;
  return { userId: id, accessToken, username, role, expiresAt: expiry };
}

/**
 * Adapter for the API's `POST /auth/register`, `POST /auth/login` and
 * `POST /auth/refresh` (`api-contracts.md` §3). Each HTTP answer becomes a
 * fixed status; the server's `message` is never read, so the player never
 * sees it (decision 22). No network, a timeout or any unexpected answer is
 * `unavailable`, and the game carries on as a guest (RN-32).
 */
export class HttpAuthService
  implements IAuthService, IAccountRegistration, ISessionRenewal
{
  constructor(
    private readonly baseUrl: string,
    private readonly request: (
      url: string,
      init?: RequestInit,
    ) => Promise<Response> = (url, init) => fetch(url, init),
    private readonly timeoutMs = 10000,
    private readonly clock: IClock = { now: Date.now },
  ) {}

  login(credentials: Credentials): Promise<LoginResult> {
    return this.send('login', credentials, { status: 'unavailable' });
  }

  register(credentials: Credentials): Promise<RegisterResult> {
    return this.send('register', credentials, { status: 'username-taken' });
  }

  async renew(accessToken: string): Promise<RenewSessionResult> {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        this.baseUrl.replace(/\/$/, '') + '/auth/refresh',
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken },
          signal: controller.signal,
        },
      );
      if (response.status === 401) return { status: 'unauthorized' };
      if (!response.ok) return { status: 'unavailable' };

      const session = readSession(await response.json(), this.clock.now());
      return session === null
        ? { status: 'unavailable' }
        : { status: 'renewed', session };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(deadline);
    }
  }

  /** Posts the credentials; `onConflict` is what a `409` means for the endpoint. */
  private async send<TConflict extends RegisterResult>(
    endpoint: 'login' | 'register',
    credentials: Credentials,
    onConflict: TConflict,
  ): Promise<LoginResult | TConflict> {
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        this.baseUrl.replace(/\/$/, '') + '/auth/' + endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(credentials),
          signal: controller.signal,
        },
      );
      if (response.status === 400) return { status: 'invalid-input' };
      if (response.status === 401) return { status: 'invalid-credentials' };
      if (response.status === 409) return onConflict;
      if (response.status === 429) return { status: 'rate-limited' };
      if (!response.ok) return { status: 'unavailable' };

      const session = readSession(await response.json(), this.clock.now());
      return session === null
        ? { status: 'unavailable' }
        : { status: 'authenticated', session };
    } catch {
      return { status: 'unavailable' };
    } finally {
      clearTimeout(deadline);
    }
  }
}
