import type { PlayerProgress } from '@domain/progress/player-progress';

export interface LevelPosition {
  readonly id: string;
  readonly order: number;
}

/** Returns a new array of levels sorted by ascending catalog order. */
export function orderedLevels<T extends LevelPosition>(
  levels: readonly T[],
): T[] {
  return [...levels].sort((a, b) => a.order - b.order);
}

/** Finds the level immediately following `id` in ascending catalog order. */
export function nextLevelAfter(
  levels: readonly LevelPosition[],
  id: string,
): string | null {
  const ordered = orderedLevels(levels);
  const index = ordered.findIndex((level) => level.id === id);
  return index < 0 ? null : (ordered[index + 1]?.id ?? null);
}

/** Continue from the furthest unlocked level even after an earlier insertion. */
export function currentLevel<
  T extends LevelPosition & {
    readonly locked: boolean;
    readonly completed: boolean;
  },
>(levels: readonly T[]): T | null {
  const ordered = orderedLevels(levels);
  for (let i = ordered.length - 1; i >= 0; i--) {
    const level = ordered[i];
    if (level !== undefined && !level.locked) return level;
  }
  return null;
}

type SavedLevels = PlayerProgress['levels'];

function completed(id: string, saved: SavedLevels): boolean {
  return Object.hasOwn(saved, id) && saved[id]?.completed === true;
}

/** RN-25 uses the immediately preceding published level, even across gaps. */
export function unlockedAt(
  ordered: readonly LevelPosition[],
  index: number,
  saved: SavedLevels,
): boolean {
  const previous = ordered[index - 1];
  return (
    index === 0 || (previous !== undefined && completed(previous.id, saved))
  );
}

/** Counts completed levels that are actually present on the device. */
export function completedCount(
  levels: readonly LevelPosition[],
  saved: SavedLevels,
): number {
  return levels.filter((level) => completed(level.id, saved)).length;
}
