import { GameScreenRegistryTestAPI } from '@test/builders/game-screen-registry/game-screen-registry-test-api';

describe('GameScreenRegistry', () => {
  let api: GameScreenRegistryTestAPI;

  beforeEach(() => {
    api = new GameScreenRegistryTestAPI();
  });

  it('should_return_the_registered_screen_when_its_game_is_asked_for', () => {
    // Given
    api.givenAScreenForEachOfTwoGames();

    // When
    api.whenTheScreenOfTheFirstGameIsAskedFor();

    // Then
    api.thenTheScreenIsTheOneOfTheFirstGame();
  });

  it('should_return_no_screen_when_the_game_has_none_registered', () => {
    // Given
    api.givenAScreenForOneGame();

    // When
    api.whenTheScreenOfAGameWithoutOneIsAskedFor();

    // Then: the Variant route shows "coming soon" instead.
    api.thenThereIsNoScreen();
  });

  it('should_reject_a_second_screen_and_keep_the_first_when_the_game_already_has_one', () => {
    // Given
    api.givenAScreenForOneGame();

    // When
    api.whenASecondScreenIsRegisteredForThatGame();

    // Then
    api.thenTheRegistrationIsRejected().thenTheFirstScreenRemains();
  });
});
