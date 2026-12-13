import { DEFAULT_SORT_RULES } from './sort-rules-config';

/**
 * Top-run length that completes a goal (RN-23), loaded from `sort-rules.json`
 * and passed to the cascade as configuration, never written inside it.
 */
export const DEFAULT_CLEAR_AT = DEFAULT_SORT_RULES.clearAt;
