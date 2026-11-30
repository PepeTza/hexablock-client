/**
 * Port (DIP): waits a number of milliseconds. Injected so the retry aspect's
 * waits are instant and deterministic in tests.
 */
export interface IDelay {
  wait(ms: number): Promise<void>;
}
