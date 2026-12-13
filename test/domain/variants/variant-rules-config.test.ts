import { loadLinesRuleConfig } from '@domain/variants/hexa-lines/lines-rules-config';
import {
  DEFAULT_MERGE_RULES,
  evaluateMergeCombo,
  loadMergeRuleConfig,
} from '@domain/variants/hexa-merge/merge-rules-config';
import { loadSortRuleConfig } from '@domain/variants/hexa-sort/sort-rules-config';

describe('Variant rule configs', () => {
  describe('loadLinesRuleConfig', () => {
    it('should_load_the_bundled_hexa_lines_defaults', () => {
      // Act
      const config = loadLinesRuleConfig();

      // Assert
      expect(config).toEqual({
        boardRadius: 4,
        traySize: 3,
        cellPoints: 1,
        linePoints: 10,
        streakBonus: 0.5,
      });
    });

    it('should_reject_invalid_hexa_lines_rules', () => {
      // Arrange
      const invalid = {
        boardRadius: 4,
        traySize: 0,
        cellPoints: 1,
        linePoints: 10,
        streakBonus: 0.5,
      };

      // Act / Assert
      expect(() => loadLinesRuleConfig(invalid)).toThrow(RangeError);
    });
  });

  describe('loadMergeRuleConfig', () => {
    it('should_load_the_bundled_hexa_merge_defaults', () => {
      // Act
      const config = loadMergeRuleConfig();

      // Assert
      expect(config.boardRadius).toBe(2);
      expect(config.initialTileCount).toBe(2);
      expect(config.targetTile).toBe(2048);
      expect(config.undoAllowance).toBe(1);
      expect(config.combo).toEqual({
        largeFusionValue: 128,
        streakComboMin: 2,
        fusionsComboMin: 3,
        comboSoundMin: 3,
      });
    });

    it('should_reject_invalid_hexa_merge_rules', () => {
      // Act / Assert
      expect(() => loadMergeRuleConfig('not-an-object')).toThrow(TypeError);
    });
  });

  describe('loadSortRuleConfig', () => {
    it('should_load_the_bundled_hexa_sort_defaults', () => {
      // Act
      const config = loadSortRuleConfig();

      // Assert
      expect(config).toEqual({ clearAt: 10, chipPoints: 1 });
    });

    it('should_reject_invalid_hexa_sort_rules', () => {
      // Act / Assert
      expect(() => loadSortRuleConfig({ clearAt: 1, chipPoints: 1 })).toThrow(
        RangeError,
      );
    });
  });
});

describe('evaluateMergeCombo', () => {
  it('should_reset_streak_and_sound_when_no_tiles_merged', () => {
    // Act
    const feedback = evaluateMergeCombo([], 4, DEFAULT_MERGE_RULES.combo);

    // Assert
    expect(feedback).toEqual({ combo: 0, sound: 0, nextStreak: 0 });
  });

  it('should_report_combo_from_streak_and_sound_from_combo_threshold', () => {
    // Act
    const second = evaluateMergeCombo([4], 1, DEFAULT_MERGE_RULES.combo);
    const third = evaluateMergeCombo([8], 2, DEFAULT_MERGE_RULES.combo);

    // Assert
    expect(second).toEqual({ combo: 2, sound: 0, nextStreak: 2 });
    expect(third).toEqual({ combo: 3, sound: 3, nextStreak: 3 });
  });

  it('should_count_combo_when_fusions_in_one_slide_reach_minimum', () => {
    // Act
    const feedback = evaluateMergeCombo(
      [4, 4, 8],
      0,
      DEFAULT_MERGE_RULES.combo,
    );

    // Assert
    expect(feedback).toEqual({ combo: 3, sound: 3, nextStreak: 1 });
  });

  it.each([
    { value: 64, expectedSound: 0 },
    { value: 128, expectedSound: 1 },
  ])(
    'should_trigger_large_fusion_sound_only_at_or_above_threshold ($value)',
    ({ value, expectedSound }) => {
      // Act
      const feedback = evaluateMergeCombo(
        [value],
        0,
        DEFAULT_MERGE_RULES.combo,
      );

      // Assert
      expect(feedback).toEqual({
        combo: 0,
        sound: expectedSound,
        nextStreak: 1,
      });
    },
  );
});
