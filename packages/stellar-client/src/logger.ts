const SECRET_SEED_PATTERN = /S[A-Z2-7]{55}/g;

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  component: string;
  message: string;
  context?: Record<string, unknown>;
}

export function redactSecrets(input: string): string {
  return input.replace(SECRET_SEED_PATTERN, '[REDACTED_STELLAR_SECRET]');
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.toLowerCase().includes('secret') || k.toLowerCase().includes('seed')) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v);
      }
    }
    return out;
  }
  return value;
}

export class StructuredLogger {
  private readonly component: string;
  private readonly sink: (line: string) => void;

  constructor(component: string, sink: (line: string) => void = (line) => console.log(line)) {
    this.component = component;
    this.sink = sink;
  }

  public log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      component: this.component,
      message: redactSecrets(message),
      ...(context ? { context: sanitizeValue(context) as Record<string, unknown> } : {}),
    };
    this.sink(JSON.stringify(entry));
  }

  public info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  public warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  public error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context);
  }
}
