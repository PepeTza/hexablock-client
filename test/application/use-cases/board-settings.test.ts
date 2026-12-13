import { BoardSettingsTestAPI } from '@test/builders/board-settings/board-settings-test-api';

describe('SaveBoardConfigUseCase', () => {
  let api: BoardSettingsTestAPI;

  beforeEach(() => {
    api = new BoardSettingsTestAPI();
  });

  it('should_reject_without_calling_the_server_when_the_radius_is_out_of_range', async () => {
    // Given (api-contracts §8): a radius from 2 to 6.

    // When
    await api.whenTheAdminSavesTheRadius(7);

    // Then
    api.thenItIsRefusedAsInvalid().thenTheServerReceived();
  });

  it('should_save_the_radius_when_it_is_in_range', async () => {
    // Given

    // When
    await api.whenTheAdminSavesTheRadius(6);

    // Then
    api.thenTheSavedRadiusIs(6).thenTheServerReceived(6);
  });

  it('should_reject_without_calling_the_server_when_the_game_has_no_board_config', async () => {
    // Given
    api.givenTheGame('hexa-lines');

    // When
    await api.whenTheAdminSavesTheRadius(3);

    // Then
    api.thenItIsRefusedAsInvalid().thenTheServerReceived();
  });
});
