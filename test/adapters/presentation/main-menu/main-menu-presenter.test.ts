import type { UseCaseFailure } from '@test/builders/app-presenters/failing-use-case';
import { MainMenuPresenterTestAPI } from '@test/builders/app-presenters/main-menu-presenter-test-api';
import { MenuCarouselTestAPI } from '@test/builders/app-presenters/menu-carousel-test-api';

const FAILURES: UseCaseFailure[] = ['returns-an-error', 'throws'];

describe('MainMenuPresenter', () => {
  let menu: MainMenuPresenterTestAPI;

  beforeEach(() => {
    menu = new MainMenuPresenterTestAPI();
  });

  it('should_list_variants_in_configured_order_when_loaded', async () => {
    // Given: the test's own configuration, so a new variant in the app's
    // menu never breaks it (RNF-01).
    menu
      .givenAHighScoreVariant('variant-c', 'Variant C')
      .givenALevelBasedVariant('variant-a', 'Variant A')
      .givenAHighScoreVariant('variant-b', 'Variant B');

    // When
    await menu.whenTheMenuLoads();

    // Then
    menu
      .thenTheTitleIs('HexaBlock Suite')
      .thenTheVariantsAreListedAs('variant-c', 'variant-a', 'variant-b');
  });

  it('should_show_high_score_label_when_variant_tracks_high_score', async () => {
    // Given
    menu
      .givenAHighScoreVariant('hexa-lines', 'Hexa Lines')
      .givenTheHighScoreOf('hexa-lines', 1450);

    // When
    await menu.whenTheMenuLoads();

    // Then
    menu.thenTheVariantsAre({
      gameId: 'hexa-lines',
      name: 'Hexa Lines',
      progressLabel: 'Best: 1450',
    });
  });

  it('should_show_completed_levels_label_when_variant_tracks_levels', async () => {
    // Given
    menu
      .givenALevelBasedVariant('hexa-fit', 'Hexa Fit')
      .givenTheLevelsCompletedIn('hexa-fit', 4);

    // When
    await menu.whenTheMenuLoads();

    // Then
    menu.thenTheVariantsAre({
      gameId: 'hexa-fit',
      name: 'Hexa Fit',
      progressLabel: 'Levels completed: 4',
    });
  });

  it('should_show_zero_progress_when_a_variant_has_no_saved_progress', async () => {
    // Given
    menu
      .givenAHighScoreVariant('hexa-lines', 'Hexa Lines')
      .givenALevelBasedVariant('hexa-fit', 'Hexa Fit');

    // When
    await menu.whenTheMenuLoads();

    // Then
    menu.thenTheVariantsAre(
      { gameId: 'hexa-lines', name: 'Hexa Lines', progressLabel: 'Best: 0' },
      {
        gameId: 'hexa-fit',
        name: 'Hexa Fit',
        progressLabel: 'Levels completed: 0',
      },
    );
  });

  it.each(FAILURES)(
    'should_list_every_variant_without_progress_labels_when_loading_progress_fails (%s)',
    async (failure) => {
      // Given
      menu.givenTheAppMenu().givenLoadingTheProgressFails(failure);

      // When
      await menu.whenTheMenuLoads();

      // Then
      menu
        .thenTheTitleIs('HexaBlock Suite')
        .thenEveryVariantIsListedWithoutProgress();
    },
  );

  it('should_list_new_variant_when_its_entry_is_added_to_configuration', async () => {
    // Given: the app's menu plus one more entry, whatever the app's menu
    // holds today.
    menu
      .givenTheAppMenu()
      .givenALevelBasedVariant('hexa-quest', 'Hexa Quest')
      .givenTheLevelsCompletedIn('hexa-quest', 2);

    // When
    await menu.whenTheMenuLoads();

    // Then
    menu.thenTheLastOfAllVariantsIs({
      gameId: 'hexa-quest',
      name: 'Hexa Quest',
      progressLabel: 'Levels completed: 2',
    });
  });
});

describe('Main menu carousel', () => {
  let carousel: MenuCarouselTestAPI;

  beforeEach(() => {
    carousel = new MenuCarouselTestAPI();
  });

  it.each([
    [0, -1, 3],
    [3, 1, 0],
    [0, 1, 1],
    [2, -1, 1],
  ] as const)(
    'should_wrap_around_in_both_directions_when_stepping_carousel_index (card %i, step %i)',
    (shown, step, reached) => {
      // Given
      carousel.givenACarouselOf(4).givenTheCardShownIs(shown);

      // When
      carousel.whenThePlayerSteps(step);

      // Then
      carousel.thenTheCardShownIs(reached);
    },
  );

  it('should_stay_on_the_first_card_when_the_carousel_is_empty', () => {
    // Given
    carousel.givenACarouselOf(0).givenTheCardShownIs(0);

    // When
    carousel.whenThePlayerSteps(1);

    // Then
    carousel.thenTheCardShownIs(0);
  });

  it.each([
    ['left', 'past-the-threshold', 1],
    ['left', 'at-the-threshold', 1],
    ['right', 'past-the-threshold', -1],
    ['right', 'at-the-threshold', -1],
    ['right', 'short', 0],
    ['left', 'short', 0],
  ] as const)(
    'should_resolve_swipe_direction_only_when_horizontal_distance_reaches_threshold (%s, %s)',
    (direction, distance, step) => {
      // Given: the default swipe threshold.

      // When
      carousel.whenThePlayerSwipes(direction, distance);

      // Then
      carousel.thenTheSwipeSteps(step);
    },
  );
});
