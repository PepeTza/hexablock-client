import type { IMergeable } from '@domain/engine/board/mergeable';

/**
 * Test cell type: a non-numeric `IMergeable` (A + A -> B, B + B -> C). It
 * shows that the merge rules only need the `IMergeable` bound, not numbers.
 */
export class LetterTile implements IMergeable<LetterTile> {
  constructor(readonly letter: string) {}

  canMergeWith(other: LetterTile): boolean {
    return this.letter === other.letter;
  }

  mergeWith(other: LetterTile): LetterTile {
    if (!this.canMergeWith(other)) {
      throw new RangeError(`Cannot merge ${this.letter} with ${other.letter}`);
    }
    return new LetterTile(String.fromCharCode(this.letter.charCodeAt(0) + 1));
  }
}
