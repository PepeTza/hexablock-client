import { BoardConfigHttpTestAPI } from '@test/builders/http-api/board-config-http-test-api';

describe('HttpBoardConfigReader', () => {
  let api: BoardConfigHttpTestAPI;

  beforeEach(() => {
    api = new BoardConfigHttpTestAPI();
  });

  it('should_return_the_radius_when_the_server_answers_200', async () => {
    // Given (api-contracts §8)
    api.givenTheServerSendsTheRadius('hexa-merge', 4);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api
      .thenTheDownloadedRadiusIs(4)
      .thenTheRequestWas('GET', 'board-config/hexa-merge');
  });

  it('should_encode_the_game_id_in_the_request_path', async () => {
    // Given
    api.givenTheServerSendsTheRadius('hexa/merge', 4);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa/merge');

    // Then
    api.thenTheRequestWas('GET', 'board-config/hexa%2Fmerge');
  });

  it('should_report_unavailable_when_the_server_answers_an_error', async () => {
    // Given
    api.givenTheServerAnswers(500);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api.thenItIsUnavailable();
  });

  it('should_report_unavailable_when_the_network_fails', async () => {
    // Given
    api.givenTheNetworkFails();

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api.thenItIsUnavailable();
  });

  it('should_report_unavailable_when_the_radius_is_below_the_range', async () => {
    // Given: the contract allows an integer radius from 2 to 6.
    api.givenTheServerSendsTheRadius('hexa-merge', 1);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api.thenItIsUnavailable();
  });

  it('should_report_unavailable_when_the_radius_is_above_the_range', async () => {
    // Given
    api.givenTheServerSendsTheRadius('hexa-merge', 7);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api.thenItIsUnavailable();
  });

  it('should_report_unavailable_when_the_answer_is_for_another_game', async () => {
    // Given
    api.givenTheServerSendsTheRadius('hexa-lines', 3);

    // When
    await api.whenTheBoardConfigIsDownloaded('hexa-merge');

    // Then
    api.thenItIsUnavailable();
  });
});
