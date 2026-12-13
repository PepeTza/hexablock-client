import { PlacementHapticsTestAPI } from '@test/builders/audio-settings/placement-haptics-test-api';

describe('LoadPlacementHapticsUseCase & UpdatePlacementHapticsUseCase', () => {
  let haptics: PlacementHapticsTestAPI;

  beforeEach(() => {
    haptics = new PlacementHapticsTestAPI();
  });

  it('should_default_to_enabled_when_nothing_was_stored', async () => {
    // Arrange: empty store, no legacy setting.

    // When
    await haptics.whenLoadingPlacementHaptics();

    // Then
    haptics.thenTheLoadedSettingIs(true);
  });

  it('should_load_the_stored_haptics_setting_when_present', async () => {
    // Arrange
    haptics.givenTheStoredHapticsIs(false);

    // When
    await haptics.whenLoadingPlacementHaptics();

    // Then
    haptics.thenTheLoadedSettingIs(false);
  });

  it('should_migrate_the_legacy_haptics_choice_once_when_store_is_empty', async () => {
    // Arrange
    haptics.givenTheLegacyHapticsChoiceIs(false);

    // When
    await haptics.whenLoadingPlacementHaptics();

    // Then
    haptics.thenTheLoadedSettingIs(false).thenTheStoreNowHolds(false);
  });

  it('should_save_the_updated_haptics_setting_when_changed', async () => {
    // Arrange: defaults to enabled.

    // When
    await haptics.whenUpdatingPlacementHaptics(false);

    // Then
    haptics.thenTheLoadedSettingIs(false).thenTheStoreNowHolds(false);
  });
});
