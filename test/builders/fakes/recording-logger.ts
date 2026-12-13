import type { ILogger, LogContext } from '@application/ports/logger';

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly context?: LogContext;
}

/** Fake: a logger that keeps every entry it receives, in order. */
export class RecordingLogger implements ILogger {
  private readonly recorded: LogEntry[] = [];
  private readonly waiting: {
    readonly message: string;
    readonly resolve: () => void;
  }[] = [];

  info(message: string, context?: LogContext): void {
    this.record({ level: 'info', message, context });
  }

  warn(message: string, context?: LogContext): void {
    this.record({ level: 'warn', message, context });
  }

  error(message: string, context?: LogContext): void {
    this.record({ level: 'error', message, context });
  }

  /**
   * Resolves once `message` has been logged, at any level. For work that
   * runs in the background and fires no event when it ends.
   */
  untilLogged(message: string): Promise<void> {
    if (this.wasLogged(message)) return Promise.resolve();
    return new Promise((resolve) => {
      this.waiting.push({ message, resolve });
    });
  }

  entries(): readonly LogEntry[] {
    return [...this.recorded];
  }

  warnings(): readonly Omit<LogEntry, 'level'>[] {
    return this.recorded
      .filter((entry) => entry.level === 'warn')
      .map(({ message, context }) => ({ message, context }));
  }

  private record(entry: LogEntry): void {
    this.recorded.push(entry);
    for (const waiter of [...this.waiting]) {
      if (waiter.message === entry.message) {
        this.waiting.splice(this.waiting.indexOf(waiter), 1);
        waiter.resolve();
      }
    }
  }

  private wasLogged(message: string): boolean {
    return this.recorded.some((entry) => entry.message === message);
  }
}
