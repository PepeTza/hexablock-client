import type { Either } from '@application/common/either';
import type {
  BoardSettings,
  BoardSettingsError,
} from '@application/ports/admin-board-config-repository';
import { SaveBoardConfigUseCase } from '@application/use-cases/board-settings';
import type { GameId } from '@domain/progress/player-progress';

import { InMemoryAdminBoardConfigRepository } from './in-memory-admin-board-config-repository';

/**
 * Testing API: an admin saves a game's board radius from the panel (#348).
 * `given` records the game; `when` saves a radius through
 * `SaveBoardConfigUseCase` and an in-memory server; `then` checks the
 * outcome and what reached the server.
 */
export class BoardSettingsTestAPI {
  private readonly server = new InMemoryAdminBoardConfigRepository();
  private gameId: GameId = 'hexa-merge';
  private outcome: Either<BoardSettingsError, BoardSettings> | undefined;

  givenTheGame(gameId: GameId): this {
    this.gameId = gameId;
    return this;
  }

  async whenTheAdminSavesTheRadius(radius: number): Promise<this> {
    this.outcome = await new SaveBoardConfigUseCase(this.server).execute({
      gameId: this.gameId,
      radius,
    });
    return this;
  }

  thenTheServerReceived(...radii: number[]): this {
    expect(this.server.saved).toEqual(radii);
    return this;
  }

  thenTheSavedRadiusIs(radius: number): this {
    expect(this.outcome?.kind).toBe('right');
    this.outcome?.fold(
      () => undefined,
      (settings) => expect(settings.radius).toBe(radius),
    );
    return this;
  }

  thenItIsRefusedAsInvalid(): this {
    expect(this.outcome?.kind).toBe('left');
    this.outcome?.fold(
      (error) => expect(error.code).toBe('invalid-input'),
      () => undefined,
    );
    return this;
  }
}
