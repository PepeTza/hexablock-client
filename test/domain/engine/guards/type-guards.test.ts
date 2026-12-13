import { TypeGuardValueMother } from '@test/builders/type-guards/type-guard-value-mother';
import { TypeGuardsTestAPI } from '@test/builders/type-guards/type-guards-test-api';

describe('type guards', () => {
  describe('isRecord', () => {
    it('should_reject_when_value_is_null_or_a_primitive', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenValues(
        TypeGuardValueMother.primitives(),
      );

      // When
      api.whenCheckingEachValueIsARecord();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_reject_when_value_is_an_array', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenValues(
        TypeGuardValueMother.arrays(),
      );

      // When
      api.whenCheckingEachValueIsARecord();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_reject_when_value_is_a_class_instance', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenValues(
        TypeGuardValueMother.classInstances(),
      );

      // When
      api.whenCheckingEachValueIsARecord();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_accept_when_value_is_a_plain_or_null_prototype_object', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenValues(
        TypeGuardValueMother.plainObjects(),
      );

      // When
      api.whenCheckingEachValueIsARecord();

      // Then
      api.thenEveryValueIsAccepted();
    });

    it('should_accept_when_value_is_a_plain_object_from_another_realm', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenValues(
        TypeGuardValueMother.plainObjectsFromAnotherRealm(),
      );

      // When
      api.whenCheckingEachValueIsARecord();

      // Then
      api.thenEveryValueIsAccepted();
    });
  });

  describe('isIntIn', () => {
    it('should_accept_when_value_is_an_integer_at_either_bound', () => {
      // Given
      const api = new TypeGuardsTestAPI()
        .givenBounds(2, 5)
        .givenValues([2, 3, 5]);

      // When
      api.whenCheckingEachValueIsAnIntegerInBounds();

      // Then
      api.thenEveryValueIsAccepted();
    });

    it('should_reject_when_value_is_outside_the_bounds', () => {
      // Given
      const api = new TypeGuardsTestAPI().givenBounds(2, 5).givenValues([1, 6]);

      // When
      api.whenCheckingEachValueIsAnIntegerInBounds();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_reject_when_value_is_a_fraction_or_nan', () => {
      // Given
      const api = new TypeGuardsTestAPI()
        .givenBounds(-10, 10)
        .givenValues(TypeGuardValueMother.fractionsAndNaN());

      // When
      api.whenCheckingEachValueIsAnIntegerInBounds();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_reject_when_value_is_an_unsafe_integer', () => {
      // Given
      const api = new TypeGuardsTestAPI()
        .givenBounds(0, Number.POSITIVE_INFINITY)
        .givenValues([2 ** 53, Number.POSITIVE_INFINITY]);

      // When
      api.whenCheckingEachValueIsAnIntegerInBounds();

      // Then
      api.thenEveryValueIsRejected();
    });

    it('should_reject_when_value_is_not_a_number', () => {
      // Given
      const api = new TypeGuardsTestAPI()
        .givenBounds(0, 10)
        .givenValues(TypeGuardValueMother.nonNumbers());

      // When
      api.whenCheckingEachValueIsAnIntegerInBounds();

      // Then
      api.thenEveryValueIsRejected();
    });
  });
});
