/**
 * Contract for board cell values that can combine with another value of the
 * same type (e.g. Hexa Merge tiles).
 *
 * Used as an F-bounded generic constraint (`TCell extends IMergeable<TCell>`)
 * so merge rules stay independent of a concrete tile representation while
 * guaranteeing type-safe merges at compile time.
 */
export interface IMergeable<TSelf> {
  canMergeWith(other: TSelf): boolean;
  mergeWith(other: TSelf): TSelf;
}
