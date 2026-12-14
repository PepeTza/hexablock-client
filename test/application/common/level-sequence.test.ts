import {
  completedCount,
  currentLevel,
  nextLevelAfter,
  orderedLevels,
  unlockedAt,
} from '@application/common/level-sequence';

describe('level sequence', () => {
  it('should_sort_levels_by_ascending_order_without_mutating_the_input', () => {
    // Given
    const levels = [
      { id: 'lvl-20', order: 20 },
      { id: 'lvl-01', order: 1 },
      { id: 'lvl-25', order: 25 },
      { id: 'lvl-05', order: 5 },
      { id: 'lvl-15', order: 15 },
    ];

    // When
    const ordered = orderedLevels(levels);

    // Then
    expect(ordered.map((level) => level.order)).toEqual([1, 5, 15, 20, 25]);
    expect(levels.map((level) => level.order)).toEqual([20, 1, 25, 5, 15]);
  });

  it('should_find_the_next_level_across_order_gaps_and_return_null_at_the_end', () => {
    // Given
    const levels = [
      { id: 'lvl-20', order: 20 },
      { id: 'lvl-01', order: 1 },
      { id: 'lvl-25', order: 25 },
      { id: 'lvl-05', order: 5 },
      { id: 'lvl-15', order: 15 },
    ];

    // When / Then
    expect(nextLevelAfter(levels, 'lvl-01')).toBe('lvl-05');
    expect(nextLevelAfter(levels, 'lvl-15')).toBe('lvl-20');
    expect(nextLevelAfter(levels, 'lvl-25')).toBeNull();
  });

  it('should_return_null_for_a_missing_level', () => {
    // Given
    const levels = [{ id: 'lvl-01', order: 1 }];

    // When
    const offered = nextLevelAfter(levels, 'missing');

    // Then
    expect(offered).toBeNull();
  });

  it('should_keep_the_furthest_unlocked_level_after_an_earlier_insertion', () => {
    // Given
    const levels = [
      { id: 'next', order: 20, completed: false, locked: false },
      { id: 'first', order: 1, completed: true, locked: false },
      { id: 'inserted', order: 5, completed: false, locked: false },
      { id: 'won', order: 15, completed: true, locked: true },
      { id: 'later', order: 25, completed: false, locked: true },
    ];

    // When
    const selected = currentLevel(levels);

    // Then
    expect(selected?.id).toBe('next');
  });

  it('should_select_the_last_level_when_all_levels_are_completed_and_null_when_none_unlocked', () => {
    // Given
    const allDone = [
      { id: 'lvl-25', order: 25, completed: true, locked: false },
      { id: 'lvl-01', order: 1, completed: true, locked: false },
    ];
    const allLocked = [
      { id: 'lvl-01', order: 1, completed: false, locked: true },
    ];

    // When / Then
    expect(currentLevel(allDone)?.id).toBe('lvl-25');
    expect(currentLevel([])).toBeNull();
    expect(currentLevel(allLocked)).toBeNull();
  });

  it('should_unlock_the_first_level_and_the_next_level_across_order_gaps', () => {
    // Given
    const ordered = orderedLevels([
      { id: 'lvl-01', order: 1 },
      { id: 'lvl-05', order: 5 },
      { id: 'lvl-15', order: 15 },
    ]);
    const saved = {
      'lvl-01': { completed: true, bestScore: 400, stars: 0 },
    };

    // When / Then
    expect(unlockedAt(ordered, 0, {})).toBe(true);
    expect(unlockedAt(ordered, 1, saved)).toBe(true);
    expect(unlockedAt(ordered, 2, saved)).toBe(false);
  });

  it('should_count_only_completed_levels_present_on_the_device', () => {
    // Given
    const levels = [
      { id: 'lvl-01', order: 1 },
      { id: 'lvl-05', order: 5 },
    ];
    const saved = {
      'lvl-01': { completed: true, bestScore: 300, stars: 0 },
      'lvl-05': { completed: false, bestScore: 100, stars: 0 },
      'synced-missing': { completed: true, bestScore: 500, stars: 3 },
    };

    // When
    const count = completedCount(levels, saved);

    // Then
    expect(count).toBe(1);
  });
});
