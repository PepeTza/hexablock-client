import type {
  AppActivity,
  IAppActivity,
} from '@application/ports/app-activity';

/**
 * Fake of `IAppActivity`: the test sends the app to the background and back.
 * Watching it can fail, as a platform that refuses the subscription does.
 */
export class FakeAppActivity implements IAppActivity {
  private readonly listeners = new Set<(activity: AppActivity) => void>();
  private subscribeError: Error | null = null;

  failSubscribingWith(error: Error): void {
    this.subscribeError = error;
  }

  subscribe(listener: (activity: AppActivity) => void): () => void {
    if (this.subscribeError !== null) throw this.subscribeError;
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  goTo(activity: AppActivity): void {
    this.listeners.forEach((listener) => listener(activity));
  }

  get watchers(): number {
    return this.listeners.size;
  }
}
