import { LevelCatalogHttpTestAPI } from '@test/builders/http-api/level-catalog-http-test-api';

describe('HttpLevelCatalogApi', () => {
  let api: LevelCatalogHttpTestAPI;

  beforeEach(() => {
    api = new LevelCatalogHttpTestAPI();
  });

  it('should_ask_for_the_levels_after_the_given_order_when_fetching', async () => {
    // Given
    api.givenTheServerSendsTheLevel(3);

    // When
    await api.whenTheLevelsAfterAreFetched(2);

    // Then
    api
      .thenTheLevelIsDownloaded(3)
      .thenTheRequestWas('GET', 'levels/hexa-sort?after=2');
  });

  it('should_be_unavailable_when_the_server_fails', async () => {
    // Given
    api.givenTheServerAnswers(503);

    // When
    await api.whenTheLevelsAfterAreFetched(0);

    // Then
    api.thenItIsUnavailable();
  });

  it('should_be_unavailable_when_the_answer_has_no_level_list', async () => {
    // Given
    api.givenAnAnswerWithoutALevelList();

    // When
    await api.whenTheLevelsAfterAreFetched(0);

    // Then
    api.thenItIsUnavailable();
  });

  it('should_be_unavailable_when_the_network_fails', async () => {
    // Given
    api.givenTheNetworkFails();

    // When
    await api.whenTheLevelsAfterAreFetched(0);

    // Then
    api.thenItIsUnavailable();
  });

  it('should_be_unavailable_and_cancel_when_the_server_never_answers', async () => {
    // Given
    api.givenTheServerNeverAnswers();

    // When
    await api.whenTheLevelsAfterAreFetched(0);

    // Then
    api.thenItIsUnavailable().thenTheRequestWasCancelled();
  });
});
