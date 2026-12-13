import type { LevelSelection } from '@application/use-cases/load-levels';

/** A focus refresh can return new objects for the same map. */
export function sameLevelSelection(
  a: LevelSelection,
  b: LevelSelection,
): boolean {
  return (
    a.totalStars === b.totalStars &&
    a.completedLevels === b.completedLevels &&
    a.levels.length === b.levels.length &&
    a.levels.every((level, index) => {
      const next = b.levels[index];
      return (
        next !== undefined &&
        level.id === next.id &&
        level.order === next.order &&
        level.locked === next.locked &&
        level.completed === next.completed &&
        level.stars === next.stars &&
        level.bestScore === next.bestScore
      );
    })
  );
}
