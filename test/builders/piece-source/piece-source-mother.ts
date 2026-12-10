import { FixedPieceSource } from '@domain/engine/pieces/fixed-piece-source';
import { RandomPieceSource } from '@domain/engine/pieces/random-piece-source';
import { SeededRandom } from '@domain/engine/random/seeded-random';

export type WeightedEntrySpec<T> = {
  readonly item: T;
  readonly weight: number;
};

export const DEFAULT_SEED = 42;

/**
 * Object Mother (test data): `FixedPieceSource` and `RandomPieceSource`
 * assemblies backed by `SeededRandom`.
 *
 * Exception to the standard, kept on purpose: fixed, uniform random and
 * weighted random sources have separate static assemblers because their
 * construction contracts and source strategies differ.
 */
export class PieceSourceMother {
  static aFixedSource<T>(items: readonly T[]): FixedPieceSource<T> {
    return new FixedPieceSource<T>(items);
  }

  static aUniformRandomSource<T>(
    pool: readonly T[],
    seed: number = DEFAULT_SEED,
  ): RandomPieceSource<T> {
    return RandomPieceSource.uniform(pool, new SeededRandom(seed));
  }

  static aWeightedRandomSource<T>(
    entries: readonly WeightedEntrySpec<T>[],
    seed: number = DEFAULT_SEED,
  ): RandomPieceSource<T> {
    return RandomPieceSource.weighted(entries, new SeededRandom(seed));
  }
}
