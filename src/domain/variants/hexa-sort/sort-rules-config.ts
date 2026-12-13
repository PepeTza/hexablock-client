import { isIntIn, isRecord } from '../../engine/guards/type-guards';
import rulesData from './sort-rules.json';

/** Rule values of Hexa Sort loaded from bundled variant data (RN-23, RN-40). */
export interface SortRuleConfig {
  readonly clearAt: number;
  readonly chipPoints: number;
}

/** Validates and loads the bundled Hexa Sort rule configuration (#322). */
export function loadSortRuleConfig(raw: unknown = rulesData): SortRuleConfig {
  if (!isRecord(raw)) {
    throw new TypeError('Hexa Sort rules data must be an object');
  }
  const clearAt = raw.clearAt;
  if (!isIntIn(clearAt, 2, Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Hexa Sort rule "clearAt" must be an integer >= 2');
  }
  const chipPoints = raw.chipPoints;
  if (
    typeof chipPoints !== 'number' ||
    !Number.isFinite(chipPoints) ||
    chipPoints < 0
  ) {
    throw new RangeError(
      'Hexa Sort rule "chipPoints" must be a non-negative finite number',
    );
  }
  return { clearAt, chipPoints };
}

export const DEFAULT_SORT_RULES = loadSortRuleConfig();
