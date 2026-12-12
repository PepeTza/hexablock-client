import { Either } from '@application/common/either';
import {
  type LevelDraft,
  LevelPublishError,
} from '@application/ports/level-publisher';
import { CreateLevelUseCase } from '@application/use-cases/create-level';
import type { LevelDefinition } from '@domain/content/level-definition';
import { createHexSortLevelValidator } from '@domain/variants/hexa-sort/hex-sort-level-validator';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { SortLevelEditor } from './SortLevelEditor';

afterEach(cleanup);

type ServerAnswer = (
  draft: LevelDraft,
) => Promise<Either<LevelPublishError, LevelDefinition>>;

/** The server accepts the level as level 5. */
const acceptLevel: ServerAnswer = (draft) =>
  Promise.resolve(
    Either.right({
      id: 'cf95158c-42cc-4be6-85b4-6bc7a20dea2a',
      gameId: draft.gameId,
      order: 5,
      schemaVersion: draft.schemaVersion,
      publishedAt: '2026-12-02T07:24:46.473Z',
      spec: draft.spec,
    }),
  );

/** The editor with the real use case and Sort validator, and a fake server. */
function renderEditor(confirmed = true, answer: ServerAnswer = acceptLevel) {
  const publish = vi.fn(answer);
  const confirm = vi.fn(() => confirmed);
  const validator = createHexSortLevelValidator();
  const createLevel = new CreateLevelUseCase(
    new Map([['hexa-sort', validator]]),
    { publish },
  );
  render(
    <SortLevelEditor
      createLevel={createLevel}
      validator={validator}
      confirm={confirm}
    />,
  );
  return { publish, confirm };
}

/** A cell's button; its name also says the cell's kind (`Cell 0,0, free`). */
function cellButton(key: string) {
  return screen.getByRole('button', { name: new RegExp(`^Cell ${key},`) });
}

function selectCell(key: string) {
  fireEvent.click(cellButton(key));
}

/** Selects a cell and sets its kind, as the admin does. */
function markCell(key: string, kind: 'free' | 'blocked' | 'stack') {
  selectCell(key);
  setField('Cell kind', kind);
}

/** The spec of the first publish. */
async function publishedSpec(
  publish: ReturnType<typeof renderEditor>['publish'],
) {
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
  return publish.mock.calls[0]?.[0].spec;
}

function setField(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('should_publish_the_drawn_board_and_fields_when_the_admin_publishes', async () => {
  // Arrange
  const { publish } = renderEditor();
  markCell('0,0', 'blocked');
  markCell('1,-1', 'stack');
  setField('Chips, bottom to top', '0, 0, 1');
  markCell('-1,0', 'blocked');
  markCell('-1,0', 'free');
  setField('Goals', '7');

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
  expect(publish).toHaveBeenCalledWith({
    gameId: 'hexa-sort',
    schemaVersion: 1,
    spec: {
      radius: 2,
      blocked: [{ q: 0, r: 0 }],
      initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
      colors: 3,
      tray: { size: 1, minHeight: 2, maxHeight: 5, maxColorsPerStack: 2 },
      goals: 7,
    },
    seedConfig: { mode: 'random' },
  });
});

it('should_show_the_assigned_order_when_the_server_accepts_the_level', async () => {
  // Arrange
  renderEditor();

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect((await screen.findByRole('status')).textContent).toBe(
    'Published as level 5 (cf95158c-42cc-4be6-85b4-6bc7a20dea2a).',
  );
});

it('should_show_the_validator_error_before_asking_to_confirm_when_the_level_is_invalid', async () => {
  // Arrange
  const { publish, confirm } = renderEditor();
  setField('Colors', '9');

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect((await screen.findByRole('alert')).textContent).toContain(
    'spec.colors',
  );
  expect(confirm).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
});

it('should_not_publish_when_the_admin_cancels_the_confirmation', () => {
  // Arrange
  const { publish, confirm } = renderEditor(false);

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(publish).not.toHaveBeenCalled();
});

it('should_send_a_fixed_seed_when_the_admin_chooses_fixed_mode', async () => {
  // Arrange
  const { publish } = renderEditor();
  setField('Seed mode', 'fixed');
  setField('Seed', '42');

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
  expect(publish.mock.calls[0]?.[0].seedConfig).toEqual({
    mode: 'fixed',
    value: 42,
  });
});

it('should_not_publish_when_the_fixed_seed_is_out_of_range', () => {
  // Arrange
  const { publish, confirm } = renderEditor();
  setField('Seed mode', 'fixed');
  setField('Seed', '-1');

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect(screen.getByRole('alert').textContent).toBe(
    'Use an integer seed between 0 and 4294967295.',
  );
  expect(confirm).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
});

it('should_tell_the_admin_the_level_is_valid_when_it_is_validated', () => {
  // Arrange
  const { publish } = renderEditor();

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

  // Assert
  expect(screen.getByRole('status').textContent).toBe(
    'The level is valid. It can be published.',
  );
  expect(publish).not.toHaveBeenCalled();
});

it('should_keep_a_stacks_chips_when_the_admin_selects_it_again', async () => {
  // Arrange
  const { publish } = renderEditor();
  markCell('1,-1', 'stack');
  setField('Chips, bottom to top', '0, 0, 1');
  selectCell('0,0');

  // Act
  selectCell('1,-1');

  // Assert
  expect(
    screen.getByLabelText<HTMLInputElement>('Chips, bottom to top').value,
  ).toBe('0, 0, 1');
  expect(await publishedSpec(publish)).toMatchObject({
    initialStacks: [{ cell: { q: 1, r: -1 }, chips: [0, 0, 1] }],
  });
});

it('should_not_change_a_cell_when_the_admin_only_selects_it', async () => {
  // Arrange
  const { publish } = renderEditor();

  // Act
  selectCell('0,0');
  selectCell('0,0');

  // Assert
  expect(screen.getByText('No stacks yet')).toBeTruthy();
  expect(await publishedSpec(publish)).toMatchObject({
    blocked: [],
    initialStacks: [],
  });
});

it('should_list_each_stack_with_its_chips_when_stacks_are_drawn', () => {
  // Arrange
  renderEditor();
  markCell('1,-1', 'stack');
  setField('Chips, bottom to top', '0, 0, 1');

  // Act
  markCell('-1,1', 'stack');

  // Assert
  const items = screen.getAllByRole('listitem').map((item) => item.textContent);
  // In board order, the order the stacks are published in.
  expect(items).toEqual(['-1,1: 0', '1,-1: 0, 0, 1']);
});

it('should_change_a_cell_kind_from_the_keyboard_when_it_is_selected_with_enter', async () => {
  // Arrange
  const { publish } = renderEditor();

  // Act
  fireEvent.keyDown(cellButton('0,0'), { key: 'Enter' });
  setField('Cell kind', 'blocked');

  // Assert
  expect(await publishedSpec(publish)).toMatchObject({
    blocked: [{ q: 0, r: 0 }],
  });
});

it('should_select_a_cell_when_the_admin_presses_space_on_it', () => {
  // Arrange
  renderEditor();

  // Act
  fireEvent.keyDown(cellButton('0,0'), { key: ' ' });

  // Assert
  expect(screen.getByText('Selected cell 0,0')).toBeTruthy();
  expect(screen.getByLabelText<HTMLSelectElement>('Cell kind').value).toBe(
    'free',
  );
});

it('should_name_each_cell_with_its_kind_when_the_admin_marks_it', () => {
  // Arrange
  renderEditor();

  // Act
  markCell('0,0', 'blocked');
  markCell('1,-1', 'stack');

  // Assert: a screen reader tells the kinds apart, not only the colour.
  expect(
    screen.getByRole('button', { name: 'Cell 0,0, blocked' }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cell 1,-1, stack' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cell -1,0, free' })).toBeTruthy();
});

it('should_show_the_error_and_enable_publish_again_when_the_server_rejects_the_level', async () => {
  // Arrange
  renderEditor(true, () =>
    Promise.resolve(
      Either.left(new LevelPublishError('unavailable', 'Server unavailable.')),
    ),
  );

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Server unavailable.',
  );
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Publish' }).disabled,
  ).toBe(false);
});

it('should_show_the_error_and_enable_publish_again_when_publishing_fails_unexpectedly', async () => {
  // Arrange
  renderEditor(true, () => Promise.reject(new Error('Network down.')));

  // Act
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  // Assert
  expect((await screen.findByRole('alert')).textContent).toBe('Network down.');
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Publish' }).disabled,
  ).toBe(false);
});
