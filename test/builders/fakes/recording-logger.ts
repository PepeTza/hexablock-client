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

  info(message: string, context?: LogContext): void {
    this.recorded.push({ level: 'info', message, context });
  }

  warn(message: string, context?: LogContext): void {
    this.recorded.push({ level: 'warn', message, context });
  }

  error(message: string, context?: LogContext): void {
    this.recorded.push({ level: 'error', message, context });
  }

  entries(): readonly LogEntry[] {
    return [...this.recorded];
  }

  warnings(): readonly Omit<LogEntry, 'level'>[] {
    return this.recorded
      .filter((entry) => entry.level === 'warn')
      .map(({ message, context }) => ({ message, context }));
  }
}
