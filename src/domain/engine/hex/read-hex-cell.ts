import { HexCoord } from './hex-coord';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads a level-spec cell, `{ q, r }` with exactly two safe integers
 * (api-contracts §6), or `null` when it is anything else.
 */
export function readHexCell(value: unknown): HexCoord | null {
  if (!isObject(value) || Object.keys(value).length !== 2) return null;
  const { q, r } = value;
  return typeof q === 'number' &&
    typeof r === 'number' &&
    Number.isSafeInteger(q) &&
    Number.isSafeInteger(r)
    ? new HexCoord(q, r)
    : null;
}
