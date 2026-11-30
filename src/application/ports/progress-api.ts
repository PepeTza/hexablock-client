import type { PlayerProgress } from '@domain/progress/player-progress';

/**
 * What the server answered to `PUT /progress/{gameId}` (`api-contracts.md`
 * §4): the progress merged on the server (RN-36), `invalid` (`400`, sending
 * it again cannot help), `unauthorized` (`401`, CU-11 A5) or `retry-later`
 * (`5xx`, `429`, timeout, no network or an unreadable answer).
 */
export type ProgressPushResult =
  | { readonly status: 'merged'; readonly progress: PlayerProgress }
  | { readonly status: 'invalid' }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'retry-later' };

/** What the server answered to `GET /progress`. */
export type ProgressPullResult =
  | { readonly status: 'ok'; readonly progress: readonly PlayerProgress[] }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'retry-later' };

/** Port (DIP): the API's progress endpoints (CU-11, CU-12). */
export interface IProgressApi {
  push(
    progress: PlayerProgress,
    accessToken: string,
  ): Promise<ProgressPushResult>;
  pull(accessToken: string): Promise<ProgressPullResult>;
}
