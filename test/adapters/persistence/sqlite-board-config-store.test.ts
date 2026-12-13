import { BoardConfigStoreTestAPI } from '@test/builders/local-database/board-config-store-test-api';

describe('SqliteBoardConfigStore', () => {
  let api: BoardConfigStoreTestAPI;

  beforeEach(() => {
    api = new BoardConfigStoreTestAPI();
  });

  it('should_return_null_when_nothing_is_cached', async () => {
    // Given: the content refresh never reached the server.

    // When
    await api.whenTheRadiusIsRead();

    // Then
    api.thenNothingIsCached();
  });

  it('should_return_the_cached_radius_when_one_was_stored', async () => {
    // Given (#348)
    api
      .givenTheRefreshStoredTheRadius(2)
      .givenTheRefreshStoredTheRadius(4)
      .givenTheAppIsClosedAndOpenedAgain();

    // When
    await api.whenTheRadiusIsRead();

    // Then
    api.thenTheCachedRadiusIs(4);
  });

  it('should_report_no_change_when_the_same_radius_is_stored_again', async () => {
    // Given
    api.givenTheRefreshStoredTheRadius(3).givenTheRefreshStoredTheRadius(3);

    // When
    await api.whenTheRadiusIsRead();

    // Then
    api.thenEachStoreChangedTheCache(true, false).thenTheCachedRadiusIs(3);
  });

  it('should_replace_a_corrupt_radius_when_the_refresh_stores_a_valid_one', async () => {
    // Given: a damaged row must not block the next refresh.
    api.givenTheCachedRadiusIsCorrupt().givenTheRefreshStoredTheRadius(5);

    // When
    await api.whenTheRadiusIsRead();

    // Then
    api.thenEachStoreChangedTheCache(true).thenTheCachedRadiusIs(5);
  });

  it('should_reject_when_the_cached_radius_is_corrupt', async () => {
    // Given: the caller, not the store, decides the fallback radius.
    api.givenTheCachedRadiusIsCorrupt();

    // When
    await api.whenTheRadiusIsRead();

    // Then
    api.thenItFailsNaming('board-config:hexa-merge');
  });
});
