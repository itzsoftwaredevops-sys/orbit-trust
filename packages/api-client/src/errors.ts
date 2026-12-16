export interface OrbitErrorOptions {
  code: string;
  message: string;
  status?: number;
  requestId?: string;
  retryable?: boolean;
  context?: Record<string, unknown>;
  cause?: unknown;
}

const SECRET_PATTERNS = [
  /\bS[A-Z2-7]{55}\b/g,
  /Bearer\s+[A-Za-z0-9._~+/=-]{12,}/gi,
  /(password|secret|token|privateKey|apiKey)\s*[:=]\s*["']?[^\s"',}]+/gi,
];

export function redactSensitiveString(input: string): string {
  let out = input;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, '[REDACTED]');
  }
  return out;
}

export function redactSensitiveObject(
  obj: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (/password|secret|token|private|seed|apikey/i.test(k)) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'string') {
      out[k] = redactSensitiveString(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export class OrbitTrustError extends Error {
  public readonly code: string;
  public readonly status?: number;
  public readonly requestId?: string;
  public readonly retryable: boolean;
  public readonly context?: Record<string, unknown>;

  constructor(opts: OrbitErrorOptions) {
    super(redactSensitiveString(opts.message), opts.cause ? { cause: opts.cause } : undefined);
    this.name = new.target.name;
    this.code = opts.code;
    this.status = opts.status;
    this.requestId = opts.requestId;
    this.retryable = opts.retryable ?? false;
    this.context = redactSensitiveObject(opts.context);
  }
}

export class AuthenticationError extends OrbitTrustError {}
export class AuthorizationError extends OrbitTrustError {}
export class ValidationError extends OrbitTrustError {}
export class NotFoundError extends OrbitTrustError {}
export class RateLimitError extends OrbitTrustError {}
export class NetworkError extends OrbitTrustError {}
export class PolicyViolationError extends OrbitTrustError {}
export class PaymentError extends OrbitTrustError {}
export class SettlementUnknownError extends OrbitTrustError {}
export class ProofVerificationError extends OrbitTrustError {}
export class ContractExecutionError extends OrbitTrustError {}

export function mapHttpError(params: {
  status: number;
  code?: string;
  message?: string;
  requestId?: string;
  context?: Record<string, unknown>;
}): OrbitTrustError {
  const code = params.code ?? `HTTP_${params.status}`;
  const message = params.message ?? `Request failed with status ${params.status}`;
  const base: OrbitErrorOptions = {
    code,
    message,
    status: params.status,
    requestId: params.requestId,
    context: params.context,
  };

  if (params.status === 401) return new AuthenticationError({ ...base, retryable: false });
  if (params.status === 403) return new AuthorizationError({ ...base, retryable: false });
  if (params.status === 400) return new ValidationError({ ...base, retryable: false });
  if (params.status === 404) return new NotFoundError({ ...base, retryable: false });
  if (params.status === 402 || code.startsWith('PAYMENT_')) {
    return new PaymentError({ ...base, retryable: false });
  }
  if (params.status === 429) return new RateLimitError({ ...base, retryable: true });
  if (code.includes('POLICY')) return new PolicyViolationError({ ...base, retryable: false });
  if (code.includes('PROOF')) return new ProofVerificationError({ ...base, retryable: false });
  if (code.includes('CONTRACT')) return new ContractExecutionError({ ...base, retryable: false });
  if (params.status >= 500) return new NetworkError({ ...base, retryable: true });
  return new OrbitTrustError({ ...base, retryable: false });
}
