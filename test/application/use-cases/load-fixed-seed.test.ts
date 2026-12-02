import { LoadFixedSeedUseCase } from '@application/use-cases/load-fixed-seed';
import {
  A_VARIANT_WITH_A_SEED_PER_LEVEL,
  A_VARIANT_WITH_ONE_SEED,
  A_VARIANT_WITHOUT_SEED,
  FakeSeedConfigRepository,
} from '@test/builders/seed-settings-test-builder';

describe('LoadFixedSeedUseCase', () => {
  it('should_return_the_fixed_seed_of_the_variant_when_it_has_one_seed_for_every_game', async () => {
    // Arrange
    const seeds = new FakeSeedConfigRepository().with(
      A_VARIANT_WITH_ONE_SEED.gameId,
      { mode: 'fixed', value: 42 },
    );
    const useCase = new LoadFixedSeedUseCase(seeds);

    // Act
    const result = await useCase.execute({ variant: A_VARIANT_WITH_ONE_SEED });

    // Assert
    expect(result).toEqual(expect.objectContaining({ value: 42 }));
  });

  it('should_return_the_fixed_seed_of_the_level_when_the_variant_has_a_seed_per_level', async () => {
    // Arrange
    const { gameId } = A_VARIANT_WITH_A_SEED_PER_LEVEL;
    const seeds = new FakeSeedConfigRepository()
      .with(gameId, { mode: 'fixed', value: 1 }, 'level-01')
      .with(gameId, { mode: 'fixed', value: 2 }, 'level-02');
    const useCase = new LoadFixedSeedUseCase(seeds);

    // Act
    const result = await useCase.execute({
      variant: A_VARIANT_WITH_A_SEED_PER_LEVEL,
      levelId: 'level-02',
    });

    // Assert
    expect(result).toEqual(expect.objectContaining({ value: 2 }));
  });

  it('should_use_the_variant_seed_when_a_level_is_given_to_a_variant_with_one_seed', async () => {
    // Arrange
    const seeds = new FakeSeedConfigRepository().with(
      A_VARIANT_WITH_ONE_SEED.gameId,
      { mode: 'fixed', value: 42 },
    );
    const useCase = new LoadFixedSeedUseCase(seeds);

    // Act
    const result = await useCase.execute({
      variant: A_VARIANT_WITH_ONE_SEED,
      levelId: 'level-01',
    });

    // Assert
    expect(result).toEqual(expect.objectContaining({ value: 42 }));
  });

  it.each([
    ['random', true],
    ['missing', false],
  ])(
    'should_return_no_seed_when_the_configuration_is_%s',
    async (_, stored) => {
      // Arrange
      const seeds = new FakeSeedConfigRepository();
      if (stored)
        seeds.with(A_VARIANT_WITH_ONE_SEED.gameId, { mode: 'random' });
      const useCase = new LoadFixedSeedUseCase(seeds);

      // Act
      const result = await useCase.execute({
        variant: A_VARIANT_WITH_ONE_SEED,
      });

      // Assert: the game then draws a random seed (CU-01 A3).
      expect(result.isRight()).toBe(true);
      expect(result.value).toBeUndefined();
    },
  );

  it.each([
    ['the_variant_uses_none', A_VARIANT_WITHOUT_SEED],
    ['no_level_is_given_for_a_seed_per_level', A_VARIANT_WITH_A_SEED_PER_LEVEL],
  ])('should_not_look_up_a_seed_when_%s', async (_, variant) => {
    // Arrange
    const seeds = new FakeSeedConfigRepository();
    const useCase = new LoadFixedSeedUseCase(seeds);

    // Act
    const result = await useCase.execute({ variant });

    // Assert
    expect(result.value).toBeUndefined();
    expect(seeds.lookups).toEqual([]);
  });
});
