import type { PendingScore } from './pending-score-store';

/**
 * What the server answered to a score (`api-contracts.md` §5): `accepted`
 * (`201`/`200`), `implausible` (`422`, RN-39), `invalid` (`400`),
 * `unauthorized` (`401`, CU-11 A5) or `retry-later` (`429`, `5xx`, timeout
 * or no network).
 */
export type ScoreSubmissionResult =
  'accepted' | 'implausible' | 'invalid' | 'unauthorized' | 'retry-later';

/** Port (DIP): the API's `POST /scores` endpoint (CU-13). */
export interface IScoreApi {
  submit(
    score: PendingScore,
    accessToken: string,
  ): Promise<ScoreSubmissionResult>;
}
