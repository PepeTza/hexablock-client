import { expect, it, vi } from 'vitest';

import { HttpLevelPublisher } from './http-level-publisher';

const base = 'https://example.test/api/v1/';
const token = 'synthetic-token';
const spec = { goals: 5 };
const created = {
  id: 'cf95158c-42cc-4be6-85b4-6bc7a20dea2a',
  gameId: 'hexa-sort',
  order: 5,
  schemaVersion: 1,
  publishedAt: '2026-12-02T07:24:46.473Z',
  spec,
};

function publish(request: typeof fetch) {
  return new HttpLevelPublisher(base, token, request).publish({
    gameId: 'hexa-sort',
    schemaVersion: 1,
    spec,
    seedConfig: { mode: 'fixed', value: 42 },
  });
}

it('should_post_the_level_with_the_admin_token_when_publishing', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(created, { status: 201 }));

  // Act
  const result = await publish(mock);

  // Assert
  expect(mock).toHaveBeenCalledWith(base + 'levels/hexa-sort', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: '{"schemaVersion":1,"spec":{"goals":5},"seedConfig":{"mode":"fixed","value":42}}',
  });
  expect(result).toMatchObject({ kind: 'right', value: created });
});

it('should_warn_that_the_level_was_published_when_the_answer_cannot_be_read', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response('not json', { status: 201 }));

  // Act
  const result = await publish(mock);

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: {
      code: 'unreadable-answer',
      message:
        "The level was published, but the server's answer could not be read. Check the level list before publishing again.",
    },
  });
});

it('should_return_the_server_message_when_it_answers_422', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json(
        { statusCode: 422, message: 'spec.goals must be from 1 to 99' },
        { status: 422 },
      ),
    );

  // Act
  const result = await publish(mock);

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: {
      code: 'invalid-level',
      message: 'spec.goals must be from 1 to 99',
    },
  });
});

it('should_report_a_denied_publish_when_the_server_answers_403', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 403 }));

  // Act
  const result = await publish(mock);

  // Assert
  expect(result).toMatchObject({ kind: 'left', value: { code: 'forbidden' } });
});

it('should_report_the_server_unreachable_when_the_network_fails', async () => {
  // Arrange
  const mock = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError('Failed to fetch'));

  // Act
  const result = await publish(mock);

  // Assert
  expect(result).toMatchObject({
    kind: 'left',
    value: { code: 'unavailable' },
  });
});
