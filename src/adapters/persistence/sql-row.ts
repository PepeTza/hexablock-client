import type { SqlRow } from './sql-database';

/**
 * Reads one column of a stored row, checking its type instead of trusting
 * it: a value of the wrong type means the stored data is corrupt, which is an
 * error, never a made-up default.
 */
export function integerColumn(row: SqlRow, column: string): number {
  const value = row[column];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw corrupt(column);
  }
  return value;
}

export function textColumn(row: SqlRow, column: string): string {
  const value = row[column];
  if (typeof value !== 'string') {
    throw corrupt(column);
  }
  return value;
}

/** SQLite has no boolean type: `1` is true and `0` is false. */
export function booleanColumn(row: SqlRow, column: string): boolean {
  const value = integerColumn(row, column);
  if (value !== 0 && value !== 1) {
    throw corrupt(column);
  }
  return value === 1;
}

export function nullableIntegerColumn(
  row: SqlRow,
  column: string,
): number | null {
  return row[column] === null ? null : integerColumn(row, column);
}

export function nullableTextColumn(row: SqlRow, column: string): string | null {
  return row[column] === null ? null : textColumn(row, column);
}

function corrupt(column: string): Error {
  return new Error(`Corrupt local data in column "${column}"`);
}
