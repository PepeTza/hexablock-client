import { EitherTestAPI } from '@test/builders/either/either-test-api';

describe('Either', () => {
  let api: EitherTestAPI;

  beforeEach(() => {
    api = new EitherTestAPI();
  });

  describe('a left', () => {
    it('should_be_a_left_holding_the_error_when_built_from_an_error', () => {
      // Given
      api.givenALeftWithTheError('level locked');

      // When
      api.whenItIsBuilt();

      // Then
      api.thenItIsALeftWithTheError('level locked');
    });

    it('should_keep_the_error_without_running_the_function_when_a_left_is_mapped', () => {
      // Given
      api.givenALeftWithTheError('level locked');

      // When
      api.whenItIsMappedToTheDouble();

      // Then
      api.thenItIsALeftWithTheError('level locked').thenTheFunctionDidNotRun();
    });

    it('should_keep_the_error_without_running_the_function_when_a_left_is_flat_mapped', () => {
      // Given
      api.givenALeftWithTheError('level locked');

      // When
      api.whenItIsFlatMappedToARightWithTheText('score:');

      // Then
      api.thenItIsALeftWithTheError('level locked').thenTheFunctionDidNotRun();
    });

    it('should_transform_the_error_when_the_left_side_of_a_left_is_mapped', () => {
      // Given
      api.givenALeftWithTheError('level locked');

      // When
      api.whenItsLeftSideIsMappedWithThePrefix('wrapped: ');

      // Then
      api.thenItIsALeftWithTheError('wrapped: level locked');
    });

    it('should_take_the_left_branch_when_a_left_is_folded', () => {
      // Given
      api.givenALeftWithTheError('boom');

      // When
      api.whenItIsFolded();

      // Then
      api.thenTheFoldTook('left:boom');
    });
  });

  describe('a right', () => {
    it('should_be_a_right_holding_the_value_when_built_from_a_value', () => {
      // Given
      api.givenARightWithTheValue(21);

      // When
      api.whenItIsBuilt();

      // Then
      api.thenItIsARightWithTheValue(21);
    });

    it('should_transform_the_value_when_a_right_is_mapped', () => {
      // Given
      api.givenARightWithTheValue(21);

      // When
      api.whenItIsMappedToTheDouble();

      // Then
      api.thenItIsARightWithTheValue(42);
    });

    it('should_become_the_next_right_when_a_right_is_flat_mapped_to_a_right', () => {
      // Given
      api.givenARightWithTheValue(42);

      // When
      api.whenItIsFlatMappedToARightWithTheText('score:');

      // Then
      api.thenItIsARightWithTheValue('score:42');
    });

    it('should_become_the_next_left_when_a_right_is_flat_mapped_to_a_left', () => {
      // Given
      api.givenARightWithTheValue(42);

      // When
      api.whenItIsFlatMappedToALeftWithTheError('too low');

      // Then
      api.thenItIsALeftWithTheError('too low');
    });

    it('should_keep_the_value_without_running_the_function_when_the_left_side_of_a_right_is_mapped', () => {
      // Given
      api.givenARightWithTheValue(21);

      // When
      api.whenItsLeftSideIsMappedWithThePrefix('wrapped: ');

      // Then
      api.thenItIsARightWithTheValue(21).thenTheFunctionDidNotRun();
    });

    it('should_take_the_right_branch_when_a_right_is_folded', () => {
      // Given
      api.givenARightWithTheValue(21);

      // When
      api.whenItIsFolded();

      // Then
      api.thenTheFoldTook('right:21');
    });
  });
});
