import { AppOfflineTestAPI } from '@test/builders/app-wiring/app-offline-test-api';

describe('the composition root with no API URL configured', () => {
  let offline: AppOfflineTestAPI;

  beforeEach(() => {
    offline = new AppOfflineTestAPI();
  });

  afterEach(() => {
    offline.close();
  });

  it('should_refresh_nothing_and_count_the_unreachable_downloads_when_no_server_is_configured', async () => {
    // Given an app with no server behind it

    // When
    await offline.whenTheAppOpensWithoutAServer();

    // Then
    offline.thenTheRefreshBroughtNothingAndCountedTheUnreachableDownloads();
  });
});
