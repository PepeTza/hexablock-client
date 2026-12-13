/**
 * Type guards for narrowing `unknown` data (parsed JSON, HTTP bodies, level
 * specs) into the shapes parsers read. Shared by every layer and by the
 * admin panel (via `@domain`), so they all narrow by the same rules (#347).
 */

/**
 * Whether `value` is a plain object: created by a literal, `JSON.parse` or
 * `Object.create(null)`. Rejects `null`, primitives, arrays and class
 * instances such as `Date` or `Map`.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Whether `value` is a safe integer within `[min, max]`, both included. */
export function isIntIn(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}
