import { Either } from '@application/common/either';
import {
  LevelPublishError,
  type ILevelPublisher,
  type LevelDraft,
} from '@application/ports/level-publisher';
import { LevelBuilder } from '@domain/content/level-builder';
import type { LevelDefinition } from '@domain/content/level-definition';

const UNAVAILABLE = 'The server could not be reached. Nothing was published.';
const UNREADABLE_ANSWER =
  "The level was published, but the server's answer could not be read. Check the level list before publishing again.";

/** The `message` of an error answer (api-contracts §1), when it has one. */
async function serverMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    return typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof body.message === 'string'
      ? body.message
      : null;
  } catch {
    return null;
  }
}

async function responseError(response: Response): Promise<LevelPublishError> {
  switch (response.status) {
    case 400:
    case 422:
      return new LevelPublishError(
        'invalid-level',
        (await serverMessage(response)) ?? 'The server rejected the level.',
      );
    case 401:
    case 403:
      return new LevelPublishError(
        'forbidden',
        'You are not authorized to publish levels.',
      );
    default:
      return new LevelPublishError('unavailable', UNAVAILABLE);
  }
}

/**
 * Browser HTTP adapter for CU-17: `POST /levels/{gameId}` with the admin's
 * token (api-contracts §6). The server checks the format and the role; the
 * use case has already checked the level with the game's validator.
 */
export class HttpLevelPublisher implements ILevelPublisher {
  constructor(
    private readonly baseUrl: string,
    private readonly accessToken: string,
    private readonly request: typeof fetch = (input, init) =>
      fetch(input, init),
  ) {}

  async publish({
    gameId,
    ...body
  }: LevelDraft): Promise<Either<LevelPublishError, LevelDefinition>> {
    let response: Response;
    try {
      response = await this.request(
        this.baseUrl.replace(/\/$/, '') + '/levels/' + gameId,
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + this.accessToken,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        },
      );
    } catch {
      return Either.left(new LevelPublishError('unavailable', UNAVAILABLE));
    }
    if (!response.ok) return Either.left(await responseError(response));
    // From here the level is published (RN-37): a failure must not say
    // "nothing was published", or the admin could publish it twice.
    try {
      return Either.right(LevelBuilder.fromData(await response.json()));
    } catch {
      return Either.left(
        new LevelPublishError('unreadable-answer', UNREADABLE_ANSWER),
      );
    }
  }
}
