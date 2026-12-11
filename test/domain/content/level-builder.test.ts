import { LevelBuilderTestAPI } from '@test/builders/level-builder/level-builder-test-api';

describe('LevelBuilder', () => {
  it('should_build_a_level_when_the_decoded_json_has_the_common_fields', () => {
    // Given
    const api = new LevelBuilderTestAPI();

    // When
    api.whenTheLevelIsBuilt();

    // Then
    api.thenTheLevelHoldsTheInput();
  });

  it('should_preserve_variant_data_when_the_game_and_version_are_new', () => {
    // Given
    const api = new LevelBuilderTestAPI().givenALevelOfAnUnknownVariant();

    // When
    api.whenTheLevelIsBuilt();

    // Then
    api.thenTheLevelHoldsTheInput();
  });

  it('should_build_an_immutable_snapshot_when_the_input_is_mutable', () => {
    // Given
    const api = new LevelBuilderTestAPI();

    // When
    api.whenTheInputChangesAfterTheLevelIsBuilt();

    // Then
    api.thenTheLevelKeepsTheOriginalSpec().thenTheLevelIsDeeplyFrozen();
  });

  it.each([
    ['level', (api: LevelBuilderTestAPI) => api.givenTheDecodedJsonIs(null)],
    ['level', (api: LevelBuilderTestAPI) => api.givenTheDecodedJsonIs([])],
    ['id', (api: LevelBuilderTestAPI) => api.givenTheField('id', ' ')],
    ['gameId', (api: LevelBuilderTestAPI) => api.givenTheField('gameId', 4)],
    ['order', (api: LevelBuilderTestAPI) => api.givenTheField('order', 0)],
    ['order', (api: LevelBuilderTestAPI) => api.givenTheField('order', 1.5)],
    [
      'schemaVersion',
      (api: LevelBuilderTestAPI) =>
        api.givenTheField('schemaVersion', undefined),
    ],
    [
      'schemaVersion',
      (api: LevelBuilderTestAPI) => api.givenTheField('schemaVersion', '1'),
    ],
    [
      'publishedAt',
      (api: LevelBuilderTestAPI) =>
        api.givenTheField('publishedAt', 'yesterday'),
    ],
    [
      'publishedAt',
      (api: LevelBuilderTestAPI) =>
        api.givenTheField('publishedAt', '2026-02-30T12:00:00Z'),
    ],
    ['spec', (api: LevelBuilderTestAPI) => api.givenTheField('spec', [])],
    ['spec', (api: LevelBuilderTestAPI) => api.givenTheField('spec', null)],
    [
      'spec.example[0].value',
      (api: LevelBuilderTestAPI) =>
        api.givenTheField('spec', { example: [{ value: NaN }] }),
    ],
  ])('should_name_the_invalid_field_when_%s_is_malformed', (field, given) => {
    // Given
    const api = given(new LevelBuilderTestAPI());

    // When
    api.whenTheLevelIsBuilt();

    // Then
    api.thenItIsRefusedWith(TypeError).thenTheRefusalNames(field);
  });

  it('should_name_the_nested_field_when_the_spec_contains_a_cycle', () => {
    // Given
    const api = new LevelBuilderTestAPI().givenASpecThatContainsItself();

    // When
    api.whenTheLevelIsBuilt();

    // Then
    api.thenItIsRefusedWith(TypeError).thenTheRefusalNames('spec.loop');
  });
});
