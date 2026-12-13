import { isIntIn, isRecord } from '../../engine/guards/type-guards';
import rulesData from './lines-rules.json';

/** Rule values of Hexa Lines loaded from bundled variant data (RN-08, D-08). */
export interface LinesRuleConfig {
  readonly boardRadius: number;
  readonly traySize: number;
  readonly cellPoints: number;
  readonly linePoints: number;
  readonly streakBonus: number;
}

function readPositiveNumber(
  raw: Record<string, unknown>,
  field: string,
  allowZero: boolean,
): number {
  const value = raw[field];
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    (allowZero ? value < 0 : value <= 0)
  ) {
    throw new RangeError(
      `Hexa Lines rule "${field}" must be a ${allowZero ? 'non-negative' : 'positive'} finite number`,
    );
  }
  return value;
}

/** Validates and loads the bundled Hexa Lines rule configuration (#322). */
export function loadLinesRuleConfig(raw: unknown = rulesData): LinesRuleConfig {
  if (!isRecord(raw)) {
    throw new TypeError('Hexa Lines rules data must be an object');
  }
  const boardRadius = raw.boardRadius;
  if (!isIntIn(boardRadius, 0, Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(
      'Hexa Lines rule "boardRadius" must be a non-negative integer',
    );
  }
  const traySize = raw.traySize;
  if (!isIntIn(traySize, 1, Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(
      'Hexa Lines rule "traySize" must be a positive integer',
    );
  }
  return {
    boardRadius,
    traySize,
    cellPoints: readPositiveNumber(raw, 'cellPoints', true),
    linePoints: readPositiveNumber(raw, 'linePoints', true),
    streakBonus: readPositiveNumber(raw, 'streakBonus', true),
  };
}

export const DEFAULT_LINES_RULES = loadLinesRuleConfig();
export const DEFAULT_LINES_BOARD_RADIUS = DEFAULT_LINES_RULES.boardRadius;
export const DEFAULT_LINES_TRAY_SIZE = DEFAULT_LINES_RULES.traySize;
export const DEFAULT_LINES_CELL_POINTS = DEFAULT_LINES_RULES.cellPoints;
export const DEFAULT_LINES_LINE_POINTS = DEFAULT_LINES_RULES.linePoints;
export const DEFAULT_LINES_STREAK_BONUS = DEFAULT_LINES_RULES.streakBonus;
