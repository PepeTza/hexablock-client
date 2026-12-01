import type { CredentialField } from '@domain/account/credential-policy';

/** Whether the player plays as a guest, is logged in, or must log in again. */
export type AccountStatus = 'guest' | 'logged-in' | 'expired';

/** What the account screen shows about the current session. */
export interface AccountViewModel {
  readonly status: AccountStatus;
  readonly headline: string;
}

/**
 * Result of submitting the account form: `done` when the session started,
 * otherwise a fixed message and, when the format was wrong, one message per
 * field. Never contains text from the server (decision 22).
 */
export interface AccountFormFeedback {
  readonly done: boolean;
  readonly message: string | null;
  readonly fieldErrors: Readonly<Partial<Record<CredentialField, string>>>;
}

/**
 * Result of asking to log out: either it is done and the screen shows the
 * new account state, or something could not be sent and the player must
 * confirm losing it (CU-11 A3), or it failed and the player is still logged
 * in. Cancelling needs nothing from the presenter: the session was kept.
 */
export type LogoutFeedback =
  | { readonly status: 'done'; readonly account: AccountViewModel }
  | { readonly status: 'confirm'; readonly warning: string }
  | {
      readonly status: 'failed';
      readonly account: AccountViewModel;
      readonly message: string;
    };
