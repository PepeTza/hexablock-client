import type { IIdGenerator } from '@application/ports/id-generator';

/** Fake: predictable ids in order, `score-1`, `score-2`… */
export class SequentialIdGenerator implements IIdGenerator {
  private count = 0;

  next(): string {
    this.count += 1;
    return `score-${this.count}`;
  }
}
