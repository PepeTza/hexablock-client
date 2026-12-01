import { SqliteSeedConfigStore } from '@adapters/persistence/sqlite-seed-config-store';
import { anInMemorySchema } from '@test/builders/node-sqlite-database';

describe('SqliteSeedConfigStore', () => {
  it('should_return_null_when_no_configuration_was_downloaded', async () => {
    // Arrange
    const store = new SqliteSeedConfigStore(anInMemorySchema().schema);

    // Act
    const config = await store.findSeedConfig('hexa-lines');

    // Assert
    expect(config).toBeNull();
  });

  it('should_return_each_levels_configuration_when_sort_entries_are_stored', async () => {
    // Arrange
    const store = new SqliteSeedConfigStore(anInMemorySchema().schema);

    // Act
    await store.replace('hexa-sort', [
      { levelId: 'sort-1', config: { mode: 'fixed', value: 42 } },
      { levelId: 'sort-2', config: { mode: 'random' } },
    ]);

    // Assert
    expect(await store.findSeedConfig('hexa-sort', 'sort-1')).toEqual({
      mode: 'fixed',
      value: 42,
    });
    expect(await store.findSeedConfig('hexa-sort', 'sort-2')).toEqual({
      mode: 'random',
    });
  });

  it('should_drop_the_previous_entries_when_the_configuration_is_replaced', async () => {
    // Arrange
    const store = new SqliteSeedConfigStore(anInMemorySchema().schema);
    await store.replace('hexa-lines', [
      { levelId: null, config: { mode: 'fixed', value: 7 } },
    ]);
    await store.replace('hexa-merge', [
      { levelId: null, config: { mode: 'fixed', value: 8 } },
    ]);

    // Act
    await store.replace('hexa-lines', [
      { levelId: null, config: { mode: 'random' } },
    ]);

    // Assert
    expect(await store.findSeedConfig('hexa-lines')).toEqual({
      mode: 'random',
    });
    expect(await store.findSeedConfig('hexa-merge')).toEqual({
      mode: 'fixed',
      value: 8,
    });
  });

  it('should_say_nothing_changed_when_the_same_configuration_is_stored_again', async () => {
    // Arrange
    const store = new SqliteSeedConfigStore(anInMemorySchema().schema);
    const entries = [
      { levelId: 'sort-2', config: { mode: 'random' as const } },
      { levelId: 'sort-1', config: { mode: 'fixed' as const, value: 4 } },
    ];
    const first = await store.replace('hexa-sort', entries);

    // Act
    const second = await store.replace('hexa-sort', entries);

    // Assert
    expect(first).toBe(true);
    expect(second).toBe(false);
  });
});
