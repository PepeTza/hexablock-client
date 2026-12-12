import { PauseOnBackgroundTestAPI } from '@test/builders/pause-on-background/pause-on-background-test-api';

describe('PauseOnBackgroundUseCase', () => {
  let api: PauseOnBackgroundTestAPI;

  beforeEach(() => {
    api = new PauseOnBackgroundTestAPI();
  });

  it('should_pause_the_game_when_the_app_goes_to_the_background', () => {
    // Given (CU-06 step 1, RN-07)
    api.givenAGameInProgress();

    // When
    api.whenTheAppGoesToThe('background');

    // Then
    api.thenTheGameIsPaused();
  });

  it('should_keep_the_game_paused_when_the_app_comes_back', () => {
    // Given (CU-06 A3: never resumes on its own)
    api.givenTheAppAlreadyWentToTheBackground();

    // When
    api.whenTheAppGoesToThe('foreground');

    // Then
    api.thenTheGameIsPaused();
  });

  it('should_keep_playing_when_the_app_only_comes_to_the_foreground', () => {
    // Given
    api.givenAGameInProgress();

    // When
    api.whenTheAppGoesToThe('foreground');

    // Then
    api.thenTheGameKeepsPlaying();
  });

  it('should_leave_the_game_alone_when_it_stopped_watching_the_app', () => {
    // Given
    api.givenTheGameStoppedWatchingTheApp();

    // When
    api.whenTheAppGoesToThe('background');

    // Then
    api.thenTheGameKeepsPlaying().thenNothingWatchesTheApp();
  });
});
