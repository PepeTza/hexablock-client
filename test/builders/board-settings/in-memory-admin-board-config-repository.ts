import { Either } from '@application/common/either';
import type {
  BoardSettings,
  BoardSettingsError,
  IAdminBoardConfigRepository,
} from '@application/ports/admin-board-config-repository';
import type { GameId } from '@domain/progress/player-progress';

/** Fake: the server's board config, recording every radius it was sent. */
export class InMemoryAdminBoardConfigRepository implements IAdminBoardConfigRepository {
  readonly saved: number[] = [];
  private settings: BoardSettings = { radius: 2, updatedAt: null };

  read(): Promise<Either<BoardSettingsError, BoardSettings>> {
    return Promise.resolve(Either.right(this.settings));
  }

  save(
    _gameId: GameId,
    radius: number,
  ): Promise<Either<BoardSettingsError, BoardSettings>> {
    this.saved.push(radius);
    this.settings = { radius, updatedAt: '2026-12-13T00:00:00.000Z' };
    return Promise.resolve(Either.right(this.settings));
  }
}
