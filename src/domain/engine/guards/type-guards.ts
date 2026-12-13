/**
 * Type guards for narrowing `unknown` data (parsed JSON, HTTP bodies, level
 * specs) into the shapes parsers read. Shared by every layer and by the
 * admin panel (via `@domain`), so they all narrow by the same rules (#347).
 */

/**
 * Whether `value` is a plain object: created by a literal, `JSON.parse` or
 * `Object.create(null)`, in this realm or another. Rejects `null`, primitives, arrays and class
 * instances such as `Date` or `Map`.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  // The prototype must be null or a root object (one with no prototype), as
  // Object.prototype is in every realm. Comparing with this realm's
  // Object.prototype would reject a body parsed in another realm (a Node
  // Response under Jest, an iframe).
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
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
