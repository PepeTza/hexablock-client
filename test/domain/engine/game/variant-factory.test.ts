import { VariantRegistryTestAPI } from '@test/builders/variant-registry/variant-registry-test-api';

describe('VariantFactoryRegistry', () => {
  it('should_return_registered_factory_when_looking_up_by_game_id', () => {
    // Given
    const api = new VariantRegistryTestAPI().givenARegisteredVariant(
      'hexa-lines',
    );

    // When
    api.whenLookingUp('hexa-lines');

    // Then
    api.thenTheRegisteredFactoryIsFound('hexa-lines');
  });

  it('should_throw_when_the_game_id_is_already_registered', () => {
    // Given
    const api = new VariantRegistryTestAPI().givenARegisteredVariant(
      'hexa-fit',
    );

    // When
    api.whenRegistering('hexa-fit');

    // Then
    api.thenItIsRefusedWith(RangeError);
  });

  it('should_throw_when_the_game_id_is_not_registered', () => {
    // Given
    const api = new VariantRegistryTestAPI().givenARegisteredVariant(
      'hexa-fit',
    );

    // When
    api.whenLookingUp('hexa-quest');

    // Then
    api.thenTheVariantIsUnknown().thenItIsRefusedWith(RangeError);
  });
});

describe('IGameSession', () => {
  it('should_not_compile_when_an_erased_session_is_used_as_a_typed_one', () => {
    // Given
    const api = new VariantRegistryTestAPI();

    // When
    api.whenAnErasedSessionIsUsedAsATypedOne();

    // Then
    api.thenOnlyTheExplicitCastCompiles();
  });
});
