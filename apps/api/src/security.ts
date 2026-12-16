import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'operator' | 'admin';
  sessionId: string;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export async function resolveSessionUser(
  pool: pg.Pool,
  authHeader: string | undefined
): Promise<AuthUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const rawToken = authHeader.slice(7).trim();
  if (rawToken.length < 32) {
    return null;
  }
  const tokenHash = sha256Hex(rawToken);
  const res = await pool.query<{
    session_id: string;
    user_id: string;
    email: string;
    display_name: string;
    role: 'user' | 'operator' | 'admin';
  }>(
    `SELECT s.id AS session_id, u.id AS user_id, u.email, u.display_name, u.role
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND u.is_active = TRUE
     LIMIT 1`,
    [tokenHash]
  );

  if (res.rows.length === 0) {
    return null;
  }
  const row = res.rows[0];
  return {
    id: row.user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    sessionId: row.session_id,
  };
}

export async function recordAuditEvent(
  pool: pg.Pool,
  params: {
    userId?: string | null;
    correlationId?: string;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    outcome: 'ALLOWED' | 'DENIED' | 'ERROR';
    ipAddress?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_events (
       user_id, correlation_id, action, resource_type, resource_id,
       outcome, ip_address, metadata_json
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      params.userId ?? null,
      params.correlationId ?? null,
      params.action,
      params.resourceType,
      params.resourceId ?? null,
      params.outcome,
      params.ipAddress ?? null,
      JSON.stringify(params.metadata ?? {}),
    ]
  );
}
