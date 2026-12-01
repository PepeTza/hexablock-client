import { HttpLevelCatalogApi } from '@adapters/http/http-level-catalog-api';
import { aLevelData } from '@test/builders/content-test-builder';

const base = 'https://example.test/api/v1/';

describe('HttpLevelCatalogApi', () => {
  it('should_ask_for_the_levels_after_the_given_order_when_fetching', async () => {
    // Arrange
    const request = jest
      .fn()
      .mockResolvedValue(Response.json({ levels: [aLevelData(3)] }));
    const api = new HttpLevelCatalogApi(base, request);

    // Act
    const download = await api.fetchAfter('hexa-sort', 2);

    // Assert
    expect(download).toEqual({ status: 'ok', levels: [aLevelData(3)] });
    expect(request).toHaveBeenCalledWith(
      base + 'levels/hexa-sort?after=2',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('should_be_unavailable_when_the_server_fails', async () => {
    // Arrange
    const request = jest
      .fn()
      .mockResolvedValue(new Response(null, { status: 503 }));
    const api = new HttpLevelCatalogApi(base, request);

    // Act
    const download = await api.fetchAfter('hexa-sort', 0);

    // Assert
    expect(download).toEqual({ status: 'unavailable' });
  });

  it('should_be_unavailable_when_the_answer_has_no_level_list', async () => {
    // Arrange
    const request = jest.fn().mockResolvedValue(Response.json({ items: [] }));
    const api = new HttpLevelCatalogApi(base, request);

    // Act
    const download = await api.fetchAfter('hexa-sort', 0);

    // Assert
    expect(download).toEqual({ status: 'unavailable' });
  });
});
