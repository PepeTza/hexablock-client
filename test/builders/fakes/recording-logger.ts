import type { ILogger, LogContext } from '@application/ports/logger';

export interface LogEntry {
  readonly message: string;
  readonly context?: LogContext;
}

/** Fake: a logger that keeps the warnings it receives; info and errors are dropped. */
export class RecordingLogger implements ILogger {
  private readonly recorded: LogEntry[] = [];

  info(): void {}

  warn(message: string, context?: LogContext): void {
    this.recorded.push({ message, context });
  }

  error(): void {}

  warnings(): readonly LogEntry[] {
    return [...this.recorded];
  }
}
