import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Either } from '@application/common/either';
import type { LevelDefinition } from '@domain/content/level-definition';
import { afterEach, expect, it, vi } from 'vitest';

import { FitLevelEditor } from './FitLevelEditor';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function fillValidDraft() {
  fireEvent.click(screen.getByRole('button', { name: 'Cell 0,0' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add piece' }));
}

const publishedLevel: LevelDefinition = {
  id: 'fit-level-id',
  order: 7,
  gameId: 'hexa-fit',
  schemaVersion: 1,
  publishedAt: '2026-12-02T00:00:00Z',
  spec: {
    figure: [{ q: 0, r: 0 }],
    pieces: ['p1-01'],
    starThresholds: { twoStars: 600, threeStars: 850 },
  },
};

it('should_show_validation_errors_when_publishing_an_invalid_draft', () => {
  // Arrange
  const execute = vi.fn();
  const confirm = vi.fn();
  render(<FitLevelEditor createLevel={{ execute }} confirm={confirm} />);
  fillValidDraft();
  fireEvent.click(screen.getByRole('button', { name: 'Cell 1,0' }));

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect(screen.getByRole('alert').textContent).toContain('Total piece area');
  expect(confirm).not.toHaveBeenCalled();
  expect(execute).not.toHaveBeenCalled();
});

it('should_keep_the_draft_unpublished_when_confirmation_is_cancelled', () => {
  // Arrange
  const execute = vi.fn();
  const confirm = vi.fn(() => false);
  render(<FitLevelEditor createLevel={{ execute }} confirm={confirm} />);
  fillValidDraft();

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect(confirm).toHaveBeenCalledWith(
    'Publish this Hexa Fit level? A published level can never be changed or removed.',
  );
  expect(execute).not.toHaveBeenCalled();
});

it('should_show_the_order_and_id_when_a_valid_draft_is_published', async () => {
  // Arrange
  const execute = vi.fn(() => Promise.resolve(Either.right(publishedLevel)));
  render(<FitLevelEditor createLevel={{ execute }} confirm={() => true} />);
  fillValidDraft();
  const publish = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Publish',
  });

  // Act
  fireEvent.click(publish);

  // Assert
  expect(publish.disabled).toBe(true);
  expect(execute).toHaveBeenCalledWith({
    gameId: 'hexa-fit',
    schemaVersion: 1,
    spec: publishedLevel.spec,
  });
  expect(
    await screen.findByText('Published as level 7 (fit-level-id).'),
  ).toBeTruthy();
  expect(publish.disabled).toBe(false);
});

it.each([
  vi.fn().mockResolvedValue(Either.left(new Error('Publication failed'))),
  vi.fn().mockRejectedValue(new Error('Publication failed')),
])('should_show_an_alert_when_publication_fails (%#)', async (execute) => {
  // Arrange
  render(<FitLevelEditor createLevel={{ execute }} confirm={() => true} />);
  fillValidDraft();

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Publication failed',
  );
});

it('should_show_the_solution_when_the_figure_and_piece_match', () => {
  // Arrange
  render(<FitLevelEditor />);

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Cell 0,0' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add piece' }));
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

  // Assert
  expect(screen.getByText('Solution found')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Fit solution' })).toBeTruthy();
});

it('should_explain_the_failure_when_the_piece_area_is_too_small', () => {
  // Arrange
  render(<FitLevelEditor />);

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Cell 0,0' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cell 1,0' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add piece' }));
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

  // Assert
  expect(screen.getByRole('alert').textContent).toContain('Total piece area');
  expect(screen.queryByRole('img', { name: 'Fit solution' })).toBeNull();
});

it('should_restore_the_figure_and_pieces_when_the_editor_reopens', () => {
  // Arrange
  const editor = render(<FitLevelEditor />);
  fireEvent.click(screen.getByRole('button', { name: 'Cell 0,0' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add piece' }));

  // Act
  editor.unmount();
  render(<FitLevelEditor />);

  // Assert
  expect(
    screen
      .getByRole('button', { name: 'Cell 0,0' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  expect(
    screen.getByRole('button', { name: 'Remove p1-01 (piece 1)' }),
  ).toBeTruthy();
});
