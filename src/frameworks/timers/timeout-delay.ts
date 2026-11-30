import type { IDelay } from '@application/ports/delay';

/** `IDelay` on the platform's `setTimeout`. */
export class TimeoutDelay implements IDelay {
  wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
