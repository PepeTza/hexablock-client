import {
  LoadBoardConfigUseCase,
  SaveBoardConfigUseCase,
} from '@application/use-cases/board-settings';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BoardSettings } from './BoardSettings';
import { HttpBoardConfigRepository } from './http-board-config-repository';

const apiBaseUrl = 'http://localhost:3000/api/v1/';
const token = 'synthetic-admin-token';

afterEach(cleanup);

function answer(radius: number, updatedAt: string | null = null) {
  return Response.json({ gameId: 'hexa-merge', config: { radius }, updatedAt });
}

function renderBoardSettings(request: typeof fetch) {
  const repository = new HttpBoardConfigRepository(apiBaseUrl, token, request);
  render(
    <BoardSettings
      game={{ gameId: 'hexa-merge', name: 'Hexa Merge' }}
      load={new LoadBoardConfigUseCase(repository)}
      save={new SaveBoardConfigUseCase(repository)}
    />,
  );
}

describe('BoardSettings', () => {
  it('should_save_the_radius_when_the_admin_submits_a_valid_one', async () => {
    // Arrange: the server still has the default board.
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(2))
      .mockResolvedValueOnce(answer(5, '2026-12-13T10:00:00.000Z'));
    renderBoardSettings(request);
    await screen.findByText('Radius 2');

    // Act
    fireEvent.change(screen.getByLabelText('Board radius'), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save board' }));

    // Assert
    expect((await screen.findByRole('status')).textContent).toBe(
      'Board settings saved.',
    );
    expect(screen.getByText('Radius 5')).toBeTruthy();
    expect(request).toHaveBeenLastCalledWith(
      apiBaseUrl + 'board-config/hexa-merge',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ radius: 5 }),
      }),
    );
  });

  it('should_show_the_server_reason_when_the_save_answers_400', async () => {
    // Arrange
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(3))
      .mockResolvedValueOnce(
        Response.json(
          { details: [{ field: 'radius', issue: 'boardRadius' }] },
          { status: 400 },
        ),
      );
    renderBoardSettings(request);
    await screen.findByText('Radius 3');

    // Act
    fireEvent.change(screen.getByLabelText('Board radius'), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save board' }));

    // Assert
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The radius must be an integer from 2 to 6.',
    );
  });

  it('should_warn_when_the_admin_shrinks_the_board', async () => {
    // Arrange (RN-43): a smaller board can reject in-progress scores.
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(answer(4));
    renderBoardSettings(request);
    await screen.findByText('Radius 4');
    const warning = /can reject the scores of games already in progress/;
    expect(screen.queryByText(warning)).toBeNull();

    // Act
    fireEvent.change(screen.getByLabelText('Board radius'), {
      target: { value: '3' },
    });

    // Assert
    expect(screen.getByText(warning)).toBeTruthy();
  });
});
