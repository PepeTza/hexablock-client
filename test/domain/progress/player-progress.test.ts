import { PlayerProgressTestAPI } from '@test/builders/player-progress/player-progress-test-api';

describe('PlayerProgress', () => {
  it('should_start_with_no_high_score_and_no_levels_when_a_variant_has_no_progress', () => {
    // Given
    const api = new PlayerProgressTestAPI();

    // When
    api.whenAVariantStartsWithNoProgress('hexa-lines');

    // Then
    api.thenTheProgressIsEmptyFor('hexa-lines');
  });

  it.each(['local', 'remote'] as const)(
    'should_keep_the_best_of_both_when_a_level_is_on_both_sides_and_%s_is_merged_first',
    (first) => {
      // Given
      const api = new PlayerProgressTestAPI()
        .givenTheLocalProgress(
          [
            ['fit-01', true, 300, 2],
            ['fit-02', false, 100, 0],
          ],
          500,
        )
        .givenTheRemoteProgress(
          [
            ['fit-01', true, 250, 3],
            ['fit-02', true, 180, 1],
          ],
          420,
        );

      // When
      api.whenBothAreMerged(first);

      // Then
      api
        .thenTheHighScoreIs(500)
        .thenTheLevelIs('fit-01', true, 300, 3)
        .thenTheLevelIs('fit-02', true, 180, 1);
    },
  );

  it.each(['local', 'remote'] as const)(
    'should_keep_a_level_when_only_the_%s_side_has_it',
    (side) => {
      // Given
      const api = new PlayerProgressTestAPI().givenTheProgressOn(side, [
        ['fit-03', true, 220, 2],
      ]);

      // When
      api.whenBothAreMerged();

      // Then
      api.thenTheLevelIs('fit-03', true, 220, 2);
    },
  );

  it('should_refuse_to_merge_when_the_variants_differ', () => {
    // Given
    const api = new PlayerProgressTestAPI().givenTheRemoteProgressBelongsTo(
      'hexa-sort',
    );

    // When
    api.whenBothAreMerged();

    // Then
    api.thenItIsRefusedWith(RangeError);
  });
});
