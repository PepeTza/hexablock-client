import type { IDelay } from '@application/ports/delay';

/** Fake: a delay that keeps how long it was asked to wait, instead of waiting. */
export class RecordingDelay implements IDelay {
  private readonly waited: number[] = [];

  wait(ms: number): Promise<void> {
    this.waited.push(ms);
    return Promise.resolve();
  }

  waits(): readonly number[] {
    return [...this.waited];
  }
}
