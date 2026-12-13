import type { CredentialIssue } from '@domain/account/credential-policy';

/** Roles the API puts in the JWT (`api-contracts.md` §1, Authentication). */
export type AuthRole = 'admin' | 'player';

export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/**
 * An authenticated account (CU-10, CU-11). `userId` is the API's `user.id`
 * (the JWT `sub`): the stable owner local data can be keyed by (#74).
 * `expiresAt` is the token's expiry in epoch milliseconds.
 */
export interface AuthSession {
  readonly userId: string;
  readonly accessToken: string;
  readonly username: string;
  readonly role: AuthRole;
  readonly expiresAt: number;
}

/**
 * Outcome of logging in. Every failure is a fixed status, never the server's
 * text, so the UI can only show messages of its own (decision 22).
 * `invalid-input` lists the broken rules when the client checked them.
 */
export type LoginResult =
  | { readonly status: 'authenticated'; readonly session: AuthSession }
  | {
      readonly status: 'invalid-input';
      readonly issues?: readonly CredentialIssue[];
    }
  | {
      readonly status:
        'invalid-credentials' | 'forbidden' | 'rate-limited' | 'unavailable';
    };

/** Outcome of registering: the login outcomes plus a taken username (CU-10 A2). */
export type RegisterResult =
  LoginResult | { readonly status: 'username-taken' };

/**
 * Outcome of renewing a session token (`POST /auth/refresh`, CU-11, RNF-10).
 * `unauthorized` means the server rejected the current token (`401`, A5);
 * `unavailable` means offline, timeout, `5xx` or an unreadable answer.
 */
export type RenewSessionResult =
  | { readonly status: 'renewed'; readonly session: AuthSession }
  | { readonly status: 'unauthorized' | 'unavailable' };

/** Port (DIP): the API's log-in endpoint (CU-11). Used by the app and the admin panel. */
export interface IAuthService {
  login(credentials: Credentials): Promise<LoginResult>;
}

/**
 * Port (DIP): the API's register endpoint (CU-10). Kept apart from
 * `IAuthService` (ISP) because only the app creates accounts; the admin panel
 * only logs in.
 */
export interface IAccountRegistration {
  register(credentials: Credentials): Promise<RegisterResult>;
}

/**
 * Port (DIP): the API's token renewal endpoint (`POST /auth/refresh`, CU-11,
 * RNF-10). Kept apart from `IAuthService` (ISP) because only the mobile app
 * persists and renews sessions; the admin panel keeps them in memory only.
 */
export interface ISessionRenewal {
  renew(accessToken: string): Promise<RenewSessionResult>;
}
