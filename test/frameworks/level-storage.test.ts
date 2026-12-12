import { createLevelStorage } from '@frameworks/storage/level-storage';
import { emptyProgress } from '@domain/progress/player-progress';

const progress = {
  findByGame: jest.fn(),
  save: jest.fn(),
  erase: jest.fn(),
  countUnsent: jest.fn(),
};
const levels = { findByGame: jest.fn() };

it('keeps progress in the current session when the browser cannot open storage', async () => {
  const open = jest
    .fn()
    .mockRejectedValue(new Error('Backend does not support this operation'));
  const storage = createLevelStorage(open, progress, levels, true);
  expect(await storage.levels.findByGame('fit')).toEqual([]);
  const record = { ...emptyProgress('fit'), highScore: 42 };
  await storage.progress.save(record);
  expect(await storage.progress.findByGame('fit')).toEqual(record);
  expect(storage.sessionOnly()).toBe(true);
  await storage.progress.erase('guest');
  expect(progress.erase).toHaveBeenCalledWith('guest');
  expect(await storage.progress.findByGame('fit')).toBeNull();
  expect(open).toHaveBeenCalledTimes(1);
});

it('propagates errors reading downloaded levels after a successful open', async () => {
  const storage = createLevelStorage(
    () => Promise.resolve(),
    progress,
    levels,
    true,
  );
  levels.findByGame.mockRejectedValueOnce(new Error('invalid level'));
  await expect(storage.levels.findByGame('fit')).rejects.toThrow(
    'invalid level',
  );
  expect(storage.sessionOnly()).toBe(false);
});

it('allows retry after an unrelated database error', async () => {
  const open = jest
    .fn()
    .mockRejectedValueOnce(new Error('migration failed'))
    .mockResolvedValue(undefined);
  const storage = createLevelStorage(open, progress, levels, true);
  await expect(storage.levels.findByGame('fit')).rejects.toThrow(
    'migration failed',
  );
  levels.findByGame.mockResolvedValueOnce([]);
  await storage.levels.findByGame('fit');
  expect(open).toHaveBeenCalledTimes(2);
});

it('preserves saved progress when the browser can open SQLite', async () => {
  const record = emptyProgress('sort');
  progress.findByGame.mockResolvedValueOnce(record);
  const storage = createLevelStorage(
    () => Promise.resolve(),
    progress,
    levels,
    true,
  );
  expect(await storage.progress.findByGame('sort')).toEqual(record);
  expect(storage.sessionOnly()).toBe(false);
});
