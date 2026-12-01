import {
  aContentRefresh,
  aLevelData,
} from '@test/builders/content-test-builder';

const ids = (levels: readonly { readonly id: string }[]) =>
  levels.map((level) => level.id);

describe('RefreshContentUseCase', () => {
  it('should_request_only_the_levels_after_the_last_stored_one_when_refreshing', async () => {
    // Arrange
    const { refresh, levelApi } = aContentRefresh()
      .withStoredLevels(1, 2)
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(levelApi.requests).toEqual([{ gameId: 'hexa-sort', after: 2 }]);
  });

  it('should_store_the_new_levels_after_the_stored_ones_when_they_are_valid', async () => {
    // Arrange
    const { refresh, levels } = aContentRefresh()
      .withStoredLevels(1)
      .withPublishedLevels(aLevelData(1), aLevelData(2), aLevelData(3))
      .build();

    // Act
    const outcome = await refresh.execute();

    // Assert
    expect(ids(levels.levels)).toEqual(['sort-1', 'sort-2', 'sort-3']);
    expect(outcome.isRight() && outcome.value.levelsStored).toBe(2);
  });

  it('should_store_only_the_levels_before_an_invalid_one_when_a_level_fails_validation', async () => {
    // Arrange
    const { refresh, levels, logger } = aContentRefresh()
      .withPublishedLevels(aLevelData(1), aLevelData(2), aLevelData(3))
      .rejectingLevels('sort-2')
      .build();

    // Act
    const outcome = await refresh.execute();

    // Assert
    expect(ids(levels.levels)).toEqual(['sort-1']);
    expect(outcome.isRight() && outcome.value.seriesStopped).toBe(1);
    expect(logger.warnings).toHaveLength(1);
  });

  it('should_stop_the_series_when_a_downloaded_level_is_malformed', async () => {
    // Arrange
    const { refresh, levels } = aContentRefresh()
      .withPublishedLevels(
        aLevelData(1),
        aLevelData(2, { publishedAt: 'yesterday' }),
        aLevelData(3),
      )
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(ids(levels.levels)).toEqual(['sort-1']);
  });

  it('should_stop_the_series_when_a_level_does_not_follow_the_last_order', async () => {
    // Arrange: the server sends level 3 twice, so the second copy is out of order.
    const { refresh, levels } = aContentRefresh()
      .withPublishedLevels(
        aLevelData(3),
        aLevelData(3, { id: 'copy' }),
        aLevelData(4),
      )
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(ids(levels.levels)).toEqual(['sort-3']);
  });

  it('should_store_no_level_when_the_variant_has_no_validator', async () => {
    // Arrange
    const { refresh, levels } = aContentRefresh()
      .withPublishedLevels(aLevelData(1))
      .withoutValidator()
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(levels.levels).toEqual([]);
  });

  it('should_keep_the_stored_content_when_the_server_cannot_be_reached', async () => {
    // Arrange
    const { refresh, levels, seedConfigs, events } = aContentRefresh()
      .withStoredLevels(1)
      .offline()
      .build();

    // Act
    const outcome = await refresh.execute();

    // Assert
    expect(ids(levels.levels)).toEqual(['sort-1']);
    expect(seedConfigs.stored.size).toBe(0);
    expect(events.published).toEqual([]);
    expect(outcome.isRight() && outcome.value.unreachable).toBe(2);
  });

  it('should_replace_the_stored_seed_configuration_when_it_is_downloaded', async () => {
    // Arrange
    const entries = [
      { levelId: 'sort-1', config: { mode: 'fixed' as const, value: 42 } },
    ];
    const { refresh, seedConfigs } = aContentRefresh()
      .withSeedConfig(entries)
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(seedConfigs.stored.get('hexa-sort')).toEqual(entries);
  });

  it('should_ask_only_for_what_each_variant_uses_when_refreshing_several_variants', async () => {
    // Arrange
    const { refresh, levelApi, seedConfigs } = aContentRefresh()
      .forVariants(
        { gameId: 'hexa-lines', usesLevels: false, usesSeed: true },
        { gameId: 'hexa-fit', usesLevels: true, usesSeed: false },
      )
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(levelApi.requests.map((request) => request.gameId)).toEqual([
      'hexa-fit',
    ]);
    expect([...seedConfigs.stored.keys()]).toEqual(['hexa-lines']);
  });

  it('should_announce_the_refreshed_variants_when_new_content_is_stored', async () => {
    // Arrange
    const { refresh, events } = aContentRefresh()
      .withPublishedLevels(aLevelData(1))
      .build();

    // Act
    await refresh.execute();

    // Assert
    expect(events.published).toEqual([
      { type: 'ContentRefreshed', gameIds: ['hexa-sort'] },
    ]);
  });

  it('should_announce_nothing_when_the_downloaded_seed_configuration_did_not_change', async () => {
    // Arrange
    const { refresh, events } = aContentRefresh()
      .withSeedConfig([{ levelId: 'sort-1', config: { mode: 'random' } }])
      .build();
    await refresh.execute();
    events.published.length = 0;

    // Act
    const outcome = await refresh.execute();

    // Assert
    expect(events.published).toEqual([]);
    expect(outcome.isRight() && outcome.value.seedConfigsReplaced).toBe(0);
  });
});
