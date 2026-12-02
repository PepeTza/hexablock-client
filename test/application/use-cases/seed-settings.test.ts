import { SeedSettingsError } from '@application/ports/admin-seed-config-repository';
import {
  LoadSeedConfigsUseCase,
  SaveSeedConfigUseCase,
} from '@application/use-cases/seed-settings';
import {
  A_VARIANT_WITH_A_SEED_PER_LEVEL,
  A_VARIANT_WITH_ONE_SEED,
  A_VARIANT_WITHOUT_SEED,
  FakeAdminSeedConfigRepository,
  THE_VARIANTS,
} from '@test/builders/seed-settings-test-builder';

const PER_LEVEL = A_VARIANT_WITH_A_SEED_PER_LEVEL.gameId;
const ONE_SEED = A_VARIANT_WITH_ONE_SEED.gameId;
const NO_SEED = A_VARIANT_WITHOUT_SEED.gameId;

it.each([0, 42, 0xffffffff])(
  'should_pass_the_level_and_seed_when_saving_a_fixed_configuration_of_a_level_with_value_%s',
  async (value) => {
    // Arrange
    const repo = new FakeAdminSeedConfigRepository();
    const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

    // Act
    const result = await useCase.execute({
      target: { gameId: PER_LEVEL, levelId: 'level-01' },
      config: { mode: 'fixed', value },
    });

    // Assert
    expect(result.kind).toBe('right');
    expect(repo.saves).toEqual([
      {
        target: { gameId: PER_LEVEL, levelId: 'level-01' },
        config: { mode: 'fixed', value },
      },
    ]);
  },
);

it.each([-1, 1.5, 2 ** 32])(
  'should_reject_a_fixed_seed_outside_the_unsigned_integer_range_when_it_is %s',
  async (value) => {
    // Arrange
    const repo = new FakeAdminSeedConfigRepository();
    const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

    // Act
    const result = await useCase.execute({
      target: { gameId: ONE_SEED },
      config: { mode: 'fixed', value },
    });

    // Assert
    expect(result).toMatchObject({
      kind: 'left',
      value: { code: 'invalid-input' },
    });
    expect(repo.saves).toEqual([]);
  },
);

it.each([undefined, ' '])(
  'should_require_a_level_when_the_variant_has_a_seed_per_level_and_the_level_is %s',
  async (levelId) => {
    // Arrange
    const repo = new FakeAdminSeedConfigRepository();
    const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

    // Act
    const result = await useCase.execute({
      target: { gameId: PER_LEVEL, levelId },
      config: { mode: 'random' },
    });

    // Assert
    expect(result).toMatchObject({
      kind: 'left',
      value: { code: 'invalid-input' },
    });
    expect(repo.saves).toEqual([]);
  },
);

it('should_reject_a_level_when_the_variant_has_one_seed_for_every_game', async () => {
  // Arrange
  const repo = new FakeAdminSeedConfigRepository();
  const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

  // Act
  const result = await useCase.execute({
    target: { gameId: ONE_SEED, levelId: 'level-01' },
    config: { mode: 'random' },
  });

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'invalid-input' },
  });
  expect(repo.saves).toEqual([]);
});

it.each([NO_SEED, 'unknown-game'])(
  'should_reject_saving_when_the_game_%s_has_no_seed',
  async (gameId) => {
    // Arrange
    const repo = new FakeAdminSeedConfigRepository();
    const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

    // Act
    const result = await useCase.execute({
      target: { gameId },
      config: { mode: 'random' },
    });

    // Assert
    expect(result).toMatchObject({
      kind: 'left',
      value: { code: 'invalid-input' },
    });
    expect(repo.saves).toEqual([]);
  },
);

it('should_keep_a_forbidden_response_when_an_admin_save_is_denied', async () => {
  // Arrange
  const repo = new FakeAdminSeedConfigRepository();
  repo.saveError = new SeedSettingsError('forbidden', 'Forbidden');
  const useCase = new SaveSeedConfigUseCase(repo, THE_VARIANTS);

  // Act
  const result = await useCase.execute({
    target: { gameId: ONE_SEED },
    config: { mode: 'random' },
  });

  // Assert
  expect(result).toMatchObject({ kind: 'left', value: { code: 'forbidden' } });
});

it('should_return_the_read_configurations_when_selecting_a_variant', async () => {
  // Arrange
  const repo = new FakeAdminSeedConfigRepository();
  repo.entries = [{ levelId: 'level-01', config: { mode: 'random' } }];
  const useCase = new LoadSeedConfigsUseCase(repo, THE_VARIANTS);

  // Act
  const result = await useCase.execute({ gameId: PER_LEVEL });

  // Assert
  expect(repo.reads).toEqual([PER_LEVEL]);
  expect(result).toMatchObject({ kind: 'right', value: repo.entries });
});

it('should_not_ask_the_server_when_loading_the_settings_of_a_game_without_a_seed', async () => {
  // Arrange
  const repo = new FakeAdminSeedConfigRepository();
  const useCase = new LoadSeedConfigsUseCase(repo, THE_VARIANTS);

  // Act
  const result = await useCase.execute({ gameId: NO_SEED });

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'invalid-input' },
  });
  expect(repo.reads).toEqual([]);
});

it('should_expose_the_error_code_when_save_is_called_on_the_concrete_use_case', async () => {
  // Arrange
  const useCase = new SaveSeedConfigUseCase(
    new FakeAdminSeedConfigRepository(),
    THE_VARIANTS,
  );

  // Act
  const result = await useCase.execute({
    target: { gameId: PER_LEVEL, levelId: ' ' },
    config: { mode: 'random' },
  });

  // Assert: reading `code` with its type fails `tsc` if the class widens to `Error`.
  const code = result.fold(
    (error) => error.code,
    () => null,
  );
  expect(code).toBe('invalid-input');
});
