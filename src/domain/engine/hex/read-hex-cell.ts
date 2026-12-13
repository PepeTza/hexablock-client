import { isRecord } from '../guards/type-guards';
import { HexCoord } from './hex-coord';

/**
 * Reads a level-spec cell, `{ q, r }` with exactly two safe integers
 * (api-contracts §6), or `null` when it is anything else.
 */
export function readHexCell(value: unknown): HexCoord | null {
  if (!isRecord(value) || Object.keys(value).length !== 2) return null;
  const { q, r } = value;
  return typeof q === 'number' &&
    typeof r === 'number' &&
    Number.isSafeInteger(q) &&
    Number.isSafeInteger(r)
    ? new HexCoord(q, r)
    : null;
}
