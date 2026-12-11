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
            { id: 'fit-01', completed: true, bestScore: 300, stars: 2 },
            { id: 'fit-02', completed: false, bestScore: 100, stars: 0 },
          ],
          500,
        )
        .givenTheRemoteProgress(
          [
            { id: 'fit-01', completed: true, bestScore: 250, stars: 3 },
            { id: 'fit-02', completed: true, bestScore: 180, stars: 1 },
          ],
          420,
        );

      // When
      api.whenBothAreMerged(first);

      // Then
      api.thenTheProgressIs('hexa-fit', 500, [
        { id: 'fit-01', completed: true, bestScore: 300, stars: 3 },
        { id: 'fit-02', completed: true, bestScore: 180, stars: 1 },
      ]);
    },
  );

  it.each(['local', 'remote'] as const)(
    'should_keep_a_level_when_only_the_%s_side_has_it',
    (side) => {
      // Given
      const api = new PlayerProgressTestAPI().givenTheProgressOn(side, [
        { id: 'fit-03', completed: true, bestScore: 220, stars: 2 },
      ]);

      // When
      api.whenBothAreMerged();

      // Then
      api.thenTheProgressIs('hexa-fit', 0, [
        { id: 'fit-03', completed: true, bestScore: 220, stars: 2 },
      ]);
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
