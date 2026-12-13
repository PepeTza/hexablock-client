import { AppGameStartTestAPI } from '@test/builders/app-wiring/app-game-start-test-api';

describe('the start of a game in the composition root', () => {
  let start: AppGameStartTestAPI;

  beforeEach(() => {
    start = new AppGameStartTestAPI();
  });

  afterEach(() => {
    start.close();
  });

  it('should_log_StartGame_with_the_game_and_its_seed_when_a_lines_game_starts', async () => {
    // Given a new app

    // When
    await start.whenALinesGameStarts();

    // Then
    start.thenTheLogShowsAStartedLinesGameWithItsSeed();
  });

  it('should_start_with_the_admin_fixed_seed_when_the_level_has_one', async () => {
    // Given
    start.givenTheAdminFixedTheSeedOfTheFirstSortLevel(4242);

    // When
    await start.whenTheFirstSortLevelStarts();

    // Then
    start.thenItStartedWithTheSeed(4242);
  });

  it('should_start_and_log_LoadFixedSeed_when_reading_the_fixed_seed_fails', async () => {
    // Given
    start
      .givenTheAdminFixedTheSeedOfTheFirstSortLevel(4242)
      .givenReadingTheSeedsFails();

    // When
    await start.whenTheFirstSortLevelStarts();

    // Then
    start.thenTheFailedSeedLookupWasLoggedAndTheGameStarted();
  });

  it('should_refuse_to_start_when_the_level_is_locked', async () => {
    // Given a new phone: no level was completed

    // When
    await start.whenTheSecondFitLevelStartsLocked();

    // Then
    start.thenTheStartWasRefusedAsLocked();
  });

  it('should_draw_the_seed_from_the_clock_when_no_fixed_seed_is_configured', async () => {
    // Given a new app with no fixed seed

    // When
    await start.whenALinesGameStarts();

    // Then
    start.thenItStartedWithTheSeedOfTheClock();
  });
});
