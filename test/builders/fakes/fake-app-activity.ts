import type {
  AppActivity,
  IAppActivity,
} from '@application/ports/app-activity';

/** Fake of `IAppActivity`: the test sends the app to the background and back. */
export class FakeAppActivity implements IAppActivity {
  private readonly listeners = new Set<(activity: AppActivity) => void>();

  subscribe(listener: (activity: AppActivity) => void): () => void {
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
