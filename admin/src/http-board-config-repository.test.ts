import { expect, it, vi } from 'vitest';

import { HttpBoardConfigRepository } from './http-board-config-repository';

const base = 'https://example.test/api/v1/';
const token = 'synthetic-token';

it('should_return_the_config_when_the_server_answers_200', async () => {
  // Arrange (api-contracts §8): never configured, so `updatedAt` is null.
  const mock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      gameId: 'hexa-merge',
      config: { radius: 2 },
      updatedAt: null,
    }),
  );
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.read('hexa-merge');

  // Assert
  expect(mock).toHaveBeenCalledWith(base + 'board-config/hexa-merge');
  expect(result).toMatchObject({
    kind: 'right',
    value: { radius: 2, updatedAt: null },
  });
});

it('should_send_the_radius_with_the_token_when_saving', async () => {
  // Arrange
  const mock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      gameId: 'hexa-merge',
      config: { radius: 3 },
      updatedAt: '2026-12-13T10:00:00.000Z',
    }),
  );
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.save('hexa-merge', 3);

  // Assert
  expect(mock).toHaveBeenCalledWith(base + 'board-config/hexa-merge', {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ radius: 3 }),
  });
  expect(result).toMatchObject({
    kind: 'right',
    value: { radius: 3, updatedAt: '2026-12-13T10:00:00.000Z' },
  });
});

it('should_report_the_radius_rule_when_the_server_answers_400', async () => {
  // Arrange
  const mock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json(
      {
        statusCode: 400,
        message: 'Validation failed',
        details: [{ field: 'radius', issue: 'boardRadius' }],
      },
      { status: 400 },
    ),
  );
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.save('hexa-merge', 3);

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: {
      code: 'invalid-input',
      message: 'The radius must be an integer from 2 to 6.',
    },
  });
});

it('should_report_forbidden_when_the_server_answers_403', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 403 }));
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.save('hexa-merge', 3);

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'forbidden' },
  });
});

it('should_report_unavailable_when_the_answer_has_a_radius_out_of_range', async () => {
  // Arrange
  const mock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      gameId: 'hexa-merge',
      config: { radius: 9 },
      updatedAt: null,
    }),
  );
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.read('hexa-merge');

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'unavailable' },
  });
});

it('should_report_unavailable_when_the_answer_is_for_another_game', async () => {
  // Arrange
  const mock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      gameId: 'hexa-lines',
      config: { radius: 3 },
      updatedAt: null,
    }),
  );
  const repository = new HttpBoardConfigRepository(base, token, mock);

  // Act
  const result = await repository.read('hexa-merge');

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'unavailable' },
  });
});
