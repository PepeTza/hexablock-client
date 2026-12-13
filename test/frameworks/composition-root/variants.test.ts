import { AppVariantsTestAPI } from '@test/builders/app-wiring/app-variants-test-api';

describe('the variants of the composition root', () => {
  let variants: AppVariantsTestAPI;

  beforeEach(() => {
    variants = new AppVariantsTestAPI();
  });

  afterEach(() => {
    variants.close();
  });

  it('should_give_every_registered_variant_a_game_screen_and_a_menu_entry_when_the_app_is_wired', () => {
    // Given the variants the app registers

    // When
    variants.whenTheAppIsWired();

    // Then
    variants.thenEveryVariantHasAScreenAndAMenuEntry();
  });

  it('should_replay_the_same_states_on_every_run_when_a_registered_variant_has_a_demo', () => {
    // Given the variants the app registers

    // When
    variants.whenEachDemoIsPlayedTwice();

    // Then
    variants.thenEveryDemoReplaysTheSameStates();
  });

  it('should_offer_a_demo_only_when_the_variant_registers_one', () => {
    // Given the variants the app registers

    // When
    variants.whenTheAppIsWired();

    // Then
    variants.thenTheMenuOffersExactlyTheRegisteredDemos();
  });

  it('should_keep_the_placeholder_when_a_variant_is_registered_without_a_demo', () => {
    // Given
    variants.givenAVariantIsRegisteredWithoutADemo();

    // When
    variants.whenTheAppIsWired();

    // Then
    variants.thenTheCardKeepsItsPlaceholder();
  });
});
