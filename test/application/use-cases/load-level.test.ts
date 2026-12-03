import { CombinedLevelRepository } from '@adapters/persistence/combined-level-repository';
import { LoadLevelUseCase } from '@application/use-cases/load-level';
import { FakeLevelStore } from '@test/builders/content-test-builder';
import {
  A_SORT_SPEC,
  aSortLevel,
} from '@test/builders/sort-variant-factory-test-builder';

describe('LoadLevelUseCase', () => {
  it('should_return_the_whole_level_with_its_spec_when_it_was_downloaded', async () => {
    // Arrange: level 1 is bundled, level 2 was downloaded.
    const downloaded = aSortLevel(2, { ...A_SORT_SPEC, goals: 9 });
    const levels = new CombinedLevelRepository(
      new FakeLevelStore([aSortLevel(1)]),
      new FakeLevelStore([downloaded]),
    );
    const useCase = new LoadLevelUseCase(levels);

    // Act
    const result = await useCase.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-02',
    });

    // Assert
    expect(result).toMatchObject({ kind: 'right', value: downloaded });
  });

  it('should_return_nothing_when_the_level_does_not_exist', async () => {
    // Arrange
    const levels = new CombinedLevelRepository(
      new FakeLevelStore([aSortLevel(1)]),
    );
    const useCase = new LoadLevelUseCase(levels);

    // Act
    const result = await useCase.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-07',
    });

    // Assert
    expect(result).toMatchObject({ kind: 'right', value: undefined });
  });
});
