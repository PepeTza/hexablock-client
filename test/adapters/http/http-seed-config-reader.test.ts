import { SeedConfigHttpTestAPI } from '@test/builders/http-api/seed-config-http-test-api';

describe('HttpSeedConfigReader', () => {
  let api: SeedConfigHttpTestAPI;

  beforeEach(() => {
    api = new SeedConfigHttpTestAPI();
  });

  describe('fetch', () => {
    it('should_return_a_fixed_seed_entry_when_the_lines_configuration_is_available', async () => {
      // Given (CU-18)
      api.givenTheServerSendsAFixedSeed('hexa-lines', 0);

      // When
      await api.whenTheSeedsAreDownloaded('hexa-lines');

      // Then
      api
        .thenTheFixedSeedDownloadIs(0)
        .thenTheRequestWas('GET', 'seed-config/hexa-lines');
    });

    it('should_encode_the_game_id_in_the_request_path', async () => {
      // Given
      api.givenTheServerSendsAFixedSeed('hexa/lines', 7);

      // When
      await api.whenTheSeedsAreDownloaded('hexa/lines');

      // Then
      api.thenTheRequestWas('GET', 'seed-config/hexa%2Flines');
    });

    it('should_read_the_level_list_when_any_variant_answers_with_levels', async () => {
      // Given: a fifth, level-based variant the reader has never heard of.
      api.givenTheServerSendsTheLevelSeeds('hexa-quest', {
        levelId: 'map-1',
        seed: 7,
      });

      // When
      await api.whenTheSeedsAreDownloaded('hexa-quest');

      // Then
      api.thenTheDownloadHolds({ levelId: 'map-1', seed: 7 });
    });

    it('should_download_every_level_entry_when_the_sort_configuration_is_fetched', async () => {
      // Given
      api.givenTheServerSendsTheLevelSeeds(
        'hexa-sort',
        { levelId: 'first', seed: 42 },
        { levelId: 'second', seed: 'random' },
      );

      // When
      await api.whenTheSeedsAreDownloaded('hexa-sort');

      // Then
      api.thenTheDownloadHolds(
        { levelId: 'first', seed: 42 },
        { levelId: 'second', seed: 'random' },
      );
    });

    it('should_be_unavailable_when_one_downloaded_entry_cannot_be_read', async () => {
      // Given
      api.givenTheServerSendsTheLevelSeeds(
        'hexa-sort',
        { levelId: 'first', seed: 42 },
        { levelId: 'second', seed: -1 },
      );

      // When
      await api.whenTheSeedsAreDownloaded('hexa-sort');

      // Then
      api.thenItIsUnavailable();
    });

    it('should_be_unavailable_when_the_network_fails', async () => {
      // Given
      api.givenTheNetworkFails();

      // When
      await api.whenTheSeedsAreDownloaded('hexa-lines');

      // Then
      api.thenItIsUnavailable();
    });

    it('should_be_unavailable_when_the_server_rejects_a_game_without_a_seed', async () => {
      // Given: `400` is the contract's answer for a variant without a seed.
      api.givenTheServerAnswers(400);

      // When
      await api.whenTheSeedsAreDownloaded('hexa-fit');

      // Then
      api.thenItIsUnavailable();
    });

    it('should_be_unavailable_when_the_answer_is_for_another_game', async () => {
      // Given
      api.givenTheServerSendsAFixedSeed('hexa-merge', 3);

      // When
      await api.whenTheSeedsAreDownloaded('hexa-lines');

      // Then
      api.thenItIsUnavailable();
    });
  });
});
