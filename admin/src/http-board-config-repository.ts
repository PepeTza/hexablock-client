import { Either } from '@application/common/either';
import {
  type BoardSettings,
  BoardSettingsError,
  type IAdminBoardConfigRepository,
} from '@application/ports/admin-board-config-repository';
import {
  isBoardRadius,
  MERGE_BOARD_RADIUS_RANGE,
} from '@domain/content/board-config';
import { isRecord } from '@domain/engine/guards/type-guards';
import type { GameId } from '@domain/progress/player-progress';

function parseSettings(data: unknown, gameId: GameId): BoardSettings | null {
  if (!isRecord(data) || data.gameId !== gameId || !isRecord(data.config))
    return null;
  const { radius } = data.config;
  const { updatedAt } = data;
  if (!isBoardRadius(radius)) return null;
  if (updatedAt !== null && typeof updatedAt !== 'string') return null;
  return { radius, updatedAt };
}

/** Whether a `400` body names the radius rule (`details[].issue`). */
function breaksTheRadiusRule(data: unknown): boolean {
  if (!isRecord(data) || !Array.isArray(data.details)) return false;
  const details: readonly unknown[] = data.details;
  return details.some(
    (detail) =>
      isRecord(detail) &&
      detail.field === 'radius' &&
      detail.issue === 'boardRadius',
  );
}

async function responseError(response: Response): Promise<BoardSettingsError> {
  switch (response.status) {
    case 400: {
      const body: unknown = await response.json().catch(() => null);
      return new BoardSettingsError(
        'invalid-input',
        breaksTheRadiusRule(body)
          ? `The radius must be an integer from ${MERGE_BOARD_RADIUS_RANGE.min} to ${MERGE_BOARD_RADIUS_RANGE.max}.`
          : 'The server rejected the board settings.',
      );
    }
    case 401:
    case 403:
      return new BoardSettingsError(
        'forbidden',
        'You are not authorized to change board settings.',
      );
    default:
      return unavailable();
  }
}

function unavailable(): BoardSettingsError {
  return new BoardSettingsError(
    'unavailable',
    'Board settings are unavailable.',
  );
}

/**
 * Browser HTTP adapter for the board config (#348, api-contracts §8):
 * `GET` reads it, `PUT` saves it with the admin's token. Authorization is
 * enforced by the server; a `400` naming the radius rule says so.
 */
export class HttpBoardConfigRepository implements IAdminBoardConfigRepository {
  constructor(
    private readonly baseUrl: string,
    private readonly accessToken: string,
    private readonly request: typeof fetch = (input, init) =>
      fetch(input, init),
  ) {}

  read(gameId: GameId): Promise<Either<BoardSettingsError, BoardSettings>> {
    return this.send(gameId, () => this.request(this.url(gameId)));
  }

  save(
    gameId: GameId,
    radius: number,
  ): Promise<Either<BoardSettingsError, BoardSettings>> {
    return this.send(gameId, () =>
      this.request(this.url(gameId), {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer ' + this.accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ radius }),
      }),
    );
  }

  private async send(
    gameId: GameId,
    call: () => Promise<Response>,
  ): Promise<Either<BoardSettingsError, BoardSettings>> {
    try {
      const response = await call();
      if (!response.ok) return Either.left(await responseError(response));
      const settings = parseSettings(await response.json(), gameId);
      return settings === null
        ? Either.left(unavailable())
        : Either.right(settings);
    } catch {
      return Either.left(unavailable());
    }
  }

  private url(gameId: GameId): string {
    return this.baseUrl.replace(/\/$/, '') + '/board-config/' + gameId;
  }
}
