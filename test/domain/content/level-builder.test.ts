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

  it.each([null, []] as const)(
    'should_name_the_level_when_the_decoded_json_is_%p',
    (json) => {
      // Given
      const api = new LevelBuilderTestAPI().givenTheDecodedJsonIs(json);

      // When
      api.whenTheLevelIsBuilt();

      // Then
      api.thenItIsRefusedWith(TypeError).thenTheRefusalNames('level');
    },
  );

  it.each([
    ['id', 'id', ' '],
    ['gameId', 'gameId', 4],
    ['order', 'order', 0],
    ['order', 'order', 1.5],
    ['schemaVersion', 'schemaVersion', undefined],
    ['schemaVersion', 'schemaVersion', '1'],
    ['publishedAt', 'publishedAt', 'yesterday'],
    ['publishedAt', 'publishedAt', '2026-02-30T12:00:00Z'],
    ['spec', 'spec', []],
    ['spec', 'spec', null],
    ['spec.example[0].value', 'spec', { example: [{ value: NaN }] }],
  ] as const)(
    'should_name_the_invalid_field_when_%s_is_malformed',
    (fieldPath, field, value) => {
      // Given
      const api = new LevelBuilderTestAPI().givenTheField(field, value);

      // When
      api.whenTheLevelIsBuilt();

      // Then
      api.thenItIsRefusedWith(TypeError).thenTheRefusalNames(fieldPath);
    },
  );

  it('should_name_the_nested_field_when_the_spec_contains_a_cycle', () => {
    // Given
    const api = new LevelBuilderTestAPI().givenASpecThatContainsItself();

    // When
    api.whenTheLevelIsBuilt();

    // Then
    api.thenItIsRefusedWith(TypeError).thenTheRefusalNames('spec.loop');
  });
});
