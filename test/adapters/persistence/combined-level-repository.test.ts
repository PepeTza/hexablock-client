import { CombinedLevelRepository } from '@adapters/persistence/combined-level-repository';
import {
  aStoredLevel,
  FakeLevelStore,
} from '@test/builders/content-test-builder';

describe('CombinedLevelRepository', () => {
  it('should_list_the_bundled_levels_then_the_downloaded_ones_once_when_both_have_levels', async () => {
    // Arrange: level 2 is bundled and was also downloaded.
    const bundled = new FakeLevelStore([aStoredLevel(1), aStoredLevel(2)]);
    const downloaded = new FakeLevelStore([aStoredLevel(2), aStoredLevel(3)]);
    const levels = new CombinedLevelRepository(bundled, downloaded);

    // Act
    const listed = await levels.findByGame('hexa-sort');

    // Assert
    expect(listed.map((level) => level.id)).toEqual([
      'sort-1',
      'sort-2',
      'sort-3',
    ]);
    expect(await levels.findById('hexa-sort', 'sort-3')).toEqual(
      aStoredLevel(3),
    );
  });
});
