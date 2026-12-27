import {
  NetworkError,
  SettlementUnknownError,
  ValidationError,
  mapHttpError,
  redactSensitiveObject,
  type OrbitTrustError,
} from './errors.js';

export interface OrbitLogger {
  debug?(message: string, context?: Record<string, unknown>): void;
  info?(message: string, context?: Record<string, unknown>): void;
  warn?(message: string, context?: Record<string, unknown>): void;
  error?(message: string, context?: Record<string, unknown>): void;
}

export interface OrbitHttpClientConfig {
  baseUrl: string;
  network?: 'stellar:testnet';
  accessToken?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  logger?: OrbitLogger;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  /**
   * Financial / state-changing mutations are NEVER retried automatically.
   * When true, a timeout yields SettlementUnknownError so callers reconcile safely.
   */
  isFinancialMutation?: boolean;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  available?: boolean;
  pagination?: { limit: number; offset: number };
  error?: { code?: string; message?: string; issues?: unknown[] };
  correlationId?: string;
}

export class OrbitHttpClient {
  public readonly baseUrl: string;
  public readonly network: 'stellar:testnet';
  private accessToken?: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly logger?: OrbitLogger;

  constructor(config: OrbitHttpClientConfig) {
    if (!config.baseUrl || !/^https?:\/\//i.test(config.baseUrl)) {
      throw new ValidationError({
        code: 'INVALID_BASE_URL',
        message: 'OrbitTrust baseUrl must be a valid http(s) URL',
      });
    }
    if (config.network && config.network !== 'stellar:testnet') {
      throw new ValidationError({
        code: 'UNSUPPORTED_NETWORK',
        message: 'ORBIT TRUST SDK currently supports stellar:testnet only',
      });
    }
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.network = config.network ?? 'stellar:testnet';
    this.accessToken = config.accessToken;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.min(3, Math.max(0, config.maxRetries ?? 2));
    this.retryDelayMs = Math.min(5_000, Math.max(0, config.retryDelayMs ?? 200));
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.logger = config.logger;
  }

  public setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  public getAccessTokenConfigured(): boolean {
    return Boolean(this.accessToken);
  }

  private buildUrl(path: string, query?: RequestOptions['query']): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined) {
          url.searchParams.set(k, String(v));
        }
      }
    }
    return url.toString();
  }

  public async request<T>(path: string, opts: RequestOptions = {}): Promise<ApiEnvelope<T>> {
    const method = opts.method ?? 'GET';
    const url = this.buildUrl(path, opts.query);
    const canRetry = method === 'GET' && !opts.isFinancialMutation;
    const maxAttempts = canRetry ? this.maxRetries + 1 : 1;

    let lastError: OrbitTrustError | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}),
        ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}),
        ...(opts.headers ?? {}),
      };

      this.logger?.debug?.('orbit.http.request', redactSensitiveObject({ method, url, attempt }));

      try {
        const res = await this.fetchImpl(url, {
          method,
          headers,
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: controller.signal,
        });
        clearTimeout(timer);

        const requestId = res.headers.get('x-request-id') ?? undefined;
        let json: ApiEnvelope<T>;
        try {
          json = (await res.json()) as ApiEnvelope<T>;
        } catch (parseErr) {
          const parseNetErr = new NetworkError({
            code: 'INVALID_JSON_RESPONSE',
            message: `Expected JSON response from ${method} ${path} (HTTP ${res.status})`,
            status: res.status,
            requestId,
            retryable: canRetry,
            cause: parseErr,
          });
          if (canRetry && attempt < maxAttempts) {
            lastError = parseNetErr;
            await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
            continue;
          }
          throw parseNetErr;
        }

        if (!res.ok || json.ok === false) {
          const mapped = mapHttpError({
            status: res.status,
            code: json.error?.code,
            message: json.error?.message,
            requestId: requestId ?? json.correlationId,
            context: json.error?.issues ? { issues: json.error.issues } : undefined,
          });
          if (mapped.retryable && canRetry && attempt < maxAttempts) {
            lastError = mapped;
            await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
            continue;
          }
          throw mapped;
        }

        return json;
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof Error && err.name === 'AbortError') {
          if (opts.isFinancialMutation) {
            throw new SettlementUnknownError({
              code: 'SETTLEMENT_TIMEOUT_RECONCILE_REQUIRED',
              message: `Request timed out during financial operation (${method} ${path}). Do not blindly retry; verify on-chain state first.`,
              retryable: false,
            });
          }
          const timeoutErr = new NetworkError({
            code: 'REQUEST_TIMEOUT',
            message: `Request timed out after ${this.timeoutMs}ms (${method} ${path})`,
            retryable: canRetry,
          });
          if (canRetry && attempt < maxAttempts) {
            lastError = timeoutErr;
            await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
            continue;
          }
          throw timeoutErr;
        }
        if (err instanceof Error && 'code' in err && 'retryable' in err) {
          throw err;
        }
        const netErr = new NetworkError({
          code: 'NETWORK_ERROR',
          message: err instanceof Error ? err.message : String(err),
          retryable: canRetry,
          cause: err,
        });
        if (canRetry && attempt < maxAttempts) {
          lastError = netErr;
          await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
          continue;
        }
        throw netErr;
      }
    }

    throw (
      lastError ??
      new NetworkError({
        code: 'UNKNOWN_HTTP_FAILURE',
        message: `Failed after ${maxAttempts} attempts`,
      })
    );
  }
}
