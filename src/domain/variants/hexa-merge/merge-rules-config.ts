import { isIntIn, isRecord } from '../../engine/guards/type-guards';
import type { WeightedEntry } from '../../engine/random/random-source';
import rulesData from './merge-rules.json';
import { Tile } from './tile';

/** Thresholds that classify a Hexa Merge slide's combo and sound feedback. */
export interface MergeComboRules {
  readonly largeFusionValue: number;
  readonly streakComboMin: number;
  readonly fusionsComboMin: number;
  readonly comboSoundMin: number;
}

/** Rule values of Hexa Merge loaded from bundled variant data (RN-28..RN-31). */
export interface MergeRuleConfig {
  readonly boardRadius: number;
  readonly initialTileCount: number;
  readonly targetTile: number;
  readonly undoAllowance: number;
  readonly spawnWeights: readonly WeightedEntry<Tile>[];
  readonly combo: MergeComboRules;
}

/** Domain evaluation of a slide's fusion combo and sound tier (#322). */
export interface MergeComboFeedback {
  readonly combo: number;
  readonly sound: number;
  readonly nextStreak: number;
}

function readInt(
  raw: Record<string, unknown>,
  field: string,
  min: number,
): number {
  const value = raw[field];
  if (!isIntIn(value, min, Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(
      `Hexa Merge rule "${field}" must be an integer >= ${min}`,
    );
  }
  return value;
}

function readSpawnWeights(raw: unknown): readonly WeightedEntry<Tile>[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new RangeError(
      'Hexa Merge rule "spawnWeights" must be a non-empty array',
    );
  }
  return raw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new TypeError(
        `Hexa Merge rule "spawnWeights[${index}]" must be an object`,
      );
    }
    const value = readInt(entry, 'value', 2);
    const weight = entry.weight;
    if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) {
      throw new RangeError(
        `Hexa Merge rule "spawnWeights[${index}].weight" must be a positive finite number`,
      );
    }
    return { item: new Tile(value), weight };
  });
}

function readComboRules(raw: unknown): MergeComboRules {
  if (!isRecord(raw)) {
    throw new TypeError('Hexa Merge rule "combo" must be an object');
  }
  return {
    largeFusionValue: readInt(raw, 'largeFusionValue', 2),
    streakComboMin: readInt(raw, 'streakComboMin', 1),
    fusionsComboMin: readInt(raw, 'fusionsComboMin', 1),
    comboSoundMin: readInt(raw, 'comboSoundMin', 1),
  };
}

/** Validates and loads the bundled Hexa Merge rule configuration (#322). */
export function loadMergeRuleConfig(raw: unknown = rulesData): MergeRuleConfig {
  if (!isRecord(raw)) {
    throw new TypeError('Hexa Merge rules data must be an object');
  }
  return {
    boardRadius: readInt(raw, 'boardRadius', 0),
    initialTileCount: readInt(raw, 'initialTileCount', 0),
    targetTile: new Tile(readInt(raw, 'targetTile', 2)).value,
    undoAllowance: readInt(raw, 'undoAllowance', 0),
    spawnWeights: readSpawnWeights(raw.spawnWeights),
    combo: readComboRules(raw.combo),
  };
}

export const DEFAULT_MERGE_RULES = loadMergeRuleConfig();

/**
 * Evaluates the combo level, sound tier, and next fusion streak from the
 * merged tile values produced by a slide (#322).
 */
export function evaluateMergeCombo(
  mergedValues: readonly number[],
  previousStreak: number,
  rules: MergeComboRules = DEFAULT_MERGE_RULES.combo,
): MergeComboFeedback {
  const fusions = mergedValues.length;
  const nextStreak = fusions === 0 ? 0 : previousStreak + 1;
  const combo = Math.max(
    nextStreak >= rules.streakComboMin ? nextStreak : 0,
    fusions >= rules.fusionsComboMin ? fusions : 0,
  );
  const hasLargeFusion = mergedValues.some(
    (value) => value >= rules.largeFusionValue,
  );
  const sound =
    combo >= rules.comboSoundMin
      ? combo
      : hasLargeFusion
        ? Math.max(1, combo)
        : 0;
  return { combo, sound, nextStreak };
}
