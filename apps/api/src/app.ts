import { allowJudgeRead, JUDGE_PUBLIC_COLUMNS, sanitizePhase4EvidenceForJudge } from './judge.js';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import pg from 'pg';
import { z, ZodError } from 'zod';
import { verifySignedEvidence, type SignedEvidenceEnvelope } from '@orbit-trust/crypto';
import {
  ALLOWED_TESTNET_ASSETS,
  MppProtocolAdapter,
  OrbitStellarX402Facilitator,
  X402_SCHEME_EXACT,
  X402_VERSION,
  buildX402PaymentRequired,
  decodeBase64Json,
  encodeBase64Json,
  issueAndPersistVerifiedReceipt,
} from '@orbit-trust/payment-gateway';
import {
  REPUTATION_SCORE_VERSION,
  computeReputationScore,
  type ReputationRecordInput,
} from '@orbit-trust/shared';
import { OrbitStellarClient } from '@orbit-trust/stellar-client';
import { loadApiConfig, type ApiConfig } from './config.js';
import {
  generateSessionToken,
  hashPassword,
  recordAuditEvent,
  resolveSessionUser,
  sha256Hex,
  verifyPassword,
  type AuthUser,
} from './security.js';

const { Pool } = pg;

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
    correlationId: string;
  }
}

const Hex64 = z.string().regex(/^[0-9a-fA-F]{64}$/, 'Must be a 64-character hex string');
const StellarPublicKey = z.string().regex(/^G[A-Z2-7]{55}$/, 'Must be a valid Stellar G-address');
const StellarAssetOrContract = z
  .string()
  .regex(/^[CG][A-Z2-7]{55}$/, 'Must be a valid Stellar contract/account address');
const PositiveIntStr = z.string().regex(/^[1-9][0-9]*$/, 'Must be a positive integer string');

const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export interface BuiltApi {
  app: FastifyInstance;
  pool: pg.Pool;
  stellar: OrbitStellarClient;
  config: ApiConfig;
}

export async function buildApp(configOverrides: Partial<ApiConfig> = {}): Promise<BuiltApi> {
  const baseConfig = loadApiConfig();
  const config: ApiConfig = { ...baseConfig, ...configOverrides };
  const judgeMode = process.env.ORBIT_JUDGE_MODE === '1' || process.env.RENDER === 'true';
  if (judgeMode && config.payment.facilitatorSecretKey?.trim()) {
    throw new Error('Remove the facilitator key in judge mode');
  }
  const pool = new Pool({ connectionString: config.databaseUrl, max: 15 });
  const stellar = new OrbitStellarClient({
    rpcUrl: config.stellarRpcUrl,
    networkPassphrase: config.stellarNetworkPassphrase,
  });
  const facilitator =
    !judgeMode && config.payment.facilitatorSecretKey
      ? new OrbitStellarX402Facilitator(config.payment.facilitatorSecretKey, config.stellarRpcUrl)
      : null;
  const mppAdapter = new MppProtocolAdapter();
  const inFlightPaymentPayloads = new Set<string>();

  const app = Fastify({
    logger: false,
    bodyLimit: 256 * 1024, // 256 KB request size limit
  });

  if (judgeMode) {
    app.addHook('onRequest', async (request, reply) => {
      if (!allowJudgeRead(request.method, request.url)) {
        return reply.code(404).send({ ok: false, error: { code: 'JUDGE_READ_ONLY' } });
      }
      return;
    });
  }

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, { origin: config.corsOrigin, credentials: true });
  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindowMs,
  });

  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'ORBIT TRUST REST API',
        version: '0.7.0-rc.1',
        description:
          'Versioned REST API for ORBIT TRUST autonomous AI agent identity, spending policies, conditional escrow, cryptographic verification, Stellar Testnet event indexing, x402 V2 agentic payments, and verifiable agent reputation.',
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer' },
        },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  // Correlation ID on every request/response
  app.addHook('onRequest', async (request, reply) => {
    const incoming = request.headers['x-request-id'];
    request.correlationId = typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();
    reply.header('x-request-id', request.correlationId);
  });

  // Centralized sanitized error handler
  app.setErrorHandler((err, request, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        correlationId: request.correlationId,
      });
    }
    const statusCode =
      typeof (err as { statusCode?: number }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    return reply.status(statusCode).send({
      ok: false,
      error: {
        code: statusCode === 429 ? 'RATE_LIMITED' : statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
        message:
          statusCode >= 500
            ? 'An internal error occurred'
            : err instanceof Error
              ? err.message
              : 'Request failed',
      },
      correlationId: request.correlationId,
    });
  });

  // Auth preHandler helper
  async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await resolveSessionUser(pool, request.headers.authorization);
    if (!user) {
      await recordAuditEvent(pool, {
        correlationId: request.correlationId,
        action: `${request.method} ${request.url}`,
        resourceType: 'auth',
        outcome: 'DENIED',
        ipAddress: request.ip,
      });
      return reply.status(401).send({
        ok: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        correlationId: request.correlationId,
      });
    }
    request.authUser = user;
  }

  // Idempotency helper for mutating endpoints
  async function withIdempotency(
    request: FastifyRequest,
    reply: FastifyReply,
    handler: () => Promise<{ status: number; body: Record<string, unknown> }>
  ) {
    const rawKey = request.headers['idempotency-key'];
    const idempotencyKey = typeof rawKey === 'string' && rawKey.trim().length > 0 ? rawKey.trim() : null;

    if (idempotencyKey && request.authUser) {
      const keyHash = sha256Hex(`${request.authUser.id}:${request.method}:${request.url}:${idempotencyKey}`);
      const existing = await pool.query<{ status_code: number; response_body: Record<string, unknown> }>(
        `SELECT status_code, response_body FROM idempotency_keys
         WHERE key_hash = $1 AND expires_at > NOW() LIMIT 1`,
        [keyHash]
      );
      if (existing.rows.length > 0) {
        reply.header('x-idempotent-replay', 'true');
        return reply.status(existing.rows[0].status_code).send(existing.rows[0].response_body);
      }

      const result = await handler();
      await pool.query(
        `INSERT INTO idempotency_keys (key_hash, user_id, method, path, status_code, response_body, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW() + INTERVAL '24 hours')
         ON CONFLICT (key_hash) DO NOTHING`,
        [
          keyHash,
          request.authUser.id,
          request.method,
          request.url,
          result.status,
          JSON.stringify(result.body),
        ]
      );
      return reply.status(result.status).send(result.body);
    }

    const result = await handler();
    return reply.status(result.status).send(result.body);
  }

  // ===========================================================================
  // HEALTH & INDEXER ENDPOINTS
  // ===========================================================================
  app.get('/health', async () => ({
    ok: true,
    service: 'orbit-trust-api',
    version: '0.3.0-rc.1',
    network: config.stellarNetwork,
  }));

  app.get('/api/v1/health', async () => ({
    ok: true,
    service: 'orbit-trust-api',
    version: '0.3.0-rc.1',
    network: config.stellarNetwork,
  }));

  app.get('/ready', async (_req, reply) => {
    try {
      await pool.query('SELECT 1');
      return { ok: true, database: 'connected', network: config.stellarNetwork };
    } catch {
      return reply.status(503).send({ ok: false, database: 'unavailable' });
    }
  });

  app.get('/api/v1/indexer/status', async () => {
    const cursors = await pool.query(
      `SELECT contract_name, contract_id, last_processed_ledger, events_indexed_total, last_run_status, updated_at
       FROM indexer_cursors ORDER BY contract_name ASC`
    );
    const totalEvents = await pool.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM contract_events'
    );
    return {
      ok: true,
      data: {
        totalIndexedEvents: Number(totalEvents.rows[0]?.count ?? 0),
        contracts: cursors.rows,
      },
    };
  });

  app.get('/api/v1/indexer/cursor', async () => {
    const cursors = await pool.query(
      `SELECT network, contract_name, contract_id, last_processed_ledger, last_paging_token, updated_at
       FROM indexer_cursors ORDER BY contract_name ASC`
    );
    return { ok: true, data: cursors.rows };
  });

  // ===========================================================================
  // AUTHENTICATION ENDPOINTS
  // ===========================================================================
  app.post(
    '/api/v1/auth/register',
    { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } },
    async (request, reply) => {
    const body = z
      .object({
        email: z.string().email().max(255),
        displayName: z.string().min(2).max(120),
        password: z.string().min(10).max(128),
      })
      .parse(request.body);

    const normalizedEmail = body.email.toLowerCase().trim();
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return reply.status(409).send({
        ok: false,
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' },
      });
    }

    const passwordHash = hashPassword(body.password);
    const userRes = await pool.query<{ id: string; email: string; display_name: string; role: string }>(
      `INSERT INTO users (email, display_name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, display_name, role`,
      [normalizedEmail, body.displayName.trim(), passwordHash]
    );
    const user = userRes.rows[0];
    const token = generateSessionToken();
    await pool.query(
      `INSERT INTO sessions (user_id, token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')`,
      [user.id, sha256Hex(token), request.headers['user-agent'] ?? null, request.ip]
    );

    await recordAuditEvent(pool, {
      userId: user.id,
      correlationId: request.correlationId,
      action: 'auth.register',
      resourceType: 'user',
      resourceId: user.id,
      outcome: 'ALLOWED',
      ipAddress: request.ip,
    });

    return reply.status(201).send({
      ok: true,
      data: {
        user: { id: user.id, email: user.email, displayName: user.display_name, role: user.role },
        accessToken: token,
      },
    });
  });

  app.post(
    '/api/v1/auth/login',
    { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } },
    async (request, reply) => {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
      })
      .parse(request.body);

    const normalizedEmail = body.email.toLowerCase().trim();
    const res = await pool.query<{
      id: string;
      email: string;
      display_name: string;
      password_hash: string;
      role: string;
      is_active: boolean;
    }>(
      'SELECT id, email, display_name, password_hash, role, is_active FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (res.rows.length === 0 || !res.rows[0].is_active || !verifyPassword(body.password, res.rows[0].password_hash)) {
      await recordAuditEvent(pool, {
        correlationId: request.correlationId,
        action: 'auth.login',
        resourceType: 'user',
        outcome: 'DENIED',
        ipAddress: request.ip,
      });
      return reply.status(401).send({
        ok: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
    }

    const user = res.rows[0];
    const token = generateSessionToken();
    await pool.query(
      `INSERT INTO sessions (user_id, token_hash, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')`,
      [user.id, sha256Hex(token), request.headers['user-agent'] ?? null, request.ip]
    );

    return {
      ok: true,
      data: {
        user: { id: user.id, email: user.email, displayName: user.display_name, role: user.role },
        accessToken: token,
      },
    };
  });

  app.post('/api/v1/auth/logout', { preHandler: requireAuth }, async (request) => {
    await pool.query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1', [
      request.authUser!.sessionId,
    ]);
    return { ok: true, data: { loggedOut: true } };
  });

  app.get('/api/v1/auth/me', { preHandler: requireAuth }, async (request) => ({
    ok: true,
    data: {
      id: request.authUser!.id,
      email: request.authUser!.email,
      displayName: request.authUser!.displayName,
      role: request.authUser!.role,
    },
  }));

  // ===========================================================================
  // AGENT ENDPOINTS
  // ===========================================================================
  app.post('/api/v1/agents', { preHandler: requireAuth }, async (request, reply) =>
    withIdempotency(request, reply, async () => {
      const body = z
        .object({
          agentIdHex: Hex64,
          ownerPublicKey: StellarPublicKey,
          keyCommitmentHex: Hex64,
          metadataUri: z.string().url().max(256),
          metadataHashHex: Hex64,
        })
        .parse(request.body);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const agentRes = await client.query(
          `INSERT INTO agents (
             agent_id_hex, user_id, network, contract_id, owner_public_key,
             key_commitment_hex, metadata_uri, metadata_hash_hex, status, chain_status
           ) VALUES ($1, $2, 'testnet', $3, $4, $5, $6, $7, 'ACTIVE', 'PENDING')
           RETURNING *`,
          [
            body.agentIdHex.toLowerCase(),
            request.authUser!.id,
            config.contracts.agentRegistry,
            body.ownerPublicKey,
            body.keyCommitmentHex.toLowerCase(),
            body.metadataUri,
            body.metadataHashHex.toLowerCase(),
          ]
        );
        const agent = agentRes.rows[0];
        await client.query(
          `INSERT INTO agent_keys (agent_id, key_commitment_hex, key_version, is_active)
           VALUES ($1, $2, 1, TRUE)`,
          [agent.id, body.keyCommitmentHex.toLowerCase()]
        );
        const txRes = await client.query(
          `INSERT INTO transactions (
             network, contract_id, method, source_public_key, user_id,
             entity_type, entity_id, status
           ) VALUES ('testnet', $1, 'register_agent', $2, $3, 'agent', $4, 'AWAITING_SIGNATURE')
           RETURNING id, status, contract_id, method`,
          [config.contracts.agentRegistry, body.ownerPublicKey, request.authUser!.id, agent.id]
        );
        await client.query('COMMIT');
        return { status: 201, body: { ok: true, data: { agent, transaction: txRes.rows[0] } } };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    })
  );

  app.get('/api/v1/agents', async (request) => {
    const query = PaginationSchema.extend({
      status: z.enum(['ACTIVE', 'SUSPENDED', 'REVOKED']).optional(),
    }).parse(request.query);
    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.agents : '*';

    const rows = query.status
      ? (
          await pool.query(
            `SELECT ${cols} FROM agents WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
            [query.status, query.limit, query.offset]
          )
        ).rows
      : (
          await pool.query(`SELECT ${cols} FROM agents ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [
            query.limit,
            query.offset,
          ])
        ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/agents/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const res = await pool.query('SELECT * FROM agents WHERE id = $1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agent not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  app.patch('/api/v1/agents/:id', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        metadataUri: z.string().url().max(256),
        metadataHashHex: Hex64,
      })
      .parse(request.body);

    const existing = await pool.query<{ user_id: string | null }>('SELECT user_id FROM agents WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agent not found' } });
    }
    if (existing.rows[0].user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      await recordAuditEvent(pool, {
        userId: request.authUser!.id,
        correlationId: request.correlationId,
        action: 'agent.update',
        resourceType: 'agent',
        resourceId: id,
        outcome: 'DENIED',
        ipAddress: request.ip,
      });
      return reply.status(403).send({
        ok: false,
        error: { code: 'FORBIDDEN', message: 'You do not own this agent record' },
      });
    }

    const updated = await pool.query(
      `UPDATE agents SET metadata_uri = $1, metadata_hash_hex = $2, updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [body.metadataUri, body.metadataHashHex.toLowerCase(), id]
    );
    return { ok: true, data: updated.rows[0] };
  });

  app.get('/api/v1/agents/:id/history', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const agent = await pool.query<{ agent_id_hex: string }>('SELECT agent_id_hex FROM agents WHERE id = $1', [id]);
    if (agent.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agent not found' } });
    }
    const keys = await pool.query('SELECT * FROM agent_keys WHERE agent_id = $1 ORDER BY key_version DESC', [id]);
    const events = await pool.query(
      `SELECT * FROM contract_events WHERE contract_id = $1 ORDER BY ledger_sequence DESC LIMIT 50`,
      [config.contracts.agentRegistry]
    );
    return { ok: true, data: { keys: keys.rows, contractEvents: events.rows } };
  });

  app.get('/api/v1/agents/:id/transactions', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const txs = await pool.query(
      `SELECT * FROM transactions WHERE entity_type = 'agent' AND entity_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [id]
    );
    return { ok: true, data: txs.rows };
  });

  // ===========================================================================
  // POLICY ENDPOINTS
  // ===========================================================================
  app.post('/api/v1/agents/:id/policies', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        policyIdHex: Hex64,
        allowedAsset: StellarAssetOrContract,
        maxPerTx: PositiveIntStr,
        maxCumulative: PositiveIntStr,
        allowedCounterparties: z.array(StellarPublicKey).max(32).default([]),
        validFrom: z.string().datetime(),
        expiresAt: z.string().datetime(),
      })
      .parse(request.body);

    if (BigInt(body.maxPerTx) > BigInt(body.maxCumulative)) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'INVALID_LIMITS', message: 'maxPerTx cannot exceed maxCumulative' },
      });
    }

    const agentRes = await pool.query<{ id: string; agent_id_hex: string; user_id: string | null; owner_public_key: string }>(
      'SELECT id, agent_id_hex, user_id, owner_public_key FROM agents WHERE id = $1',
      [id]
    );
    if (agentRes.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agent not found' } });
    }
    const agent = agentRes.rows[0];
    if (agent.user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ ok: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    }

    const inserted = await pool.query(
      `INSERT INTO policies (
         policy_id_hex, agent_id, agent_id_hex, user_id, network, contract_id,
         owner_public_key, allowed_asset, max_per_tx, max_cumulative,
         allowed_counterparties, valid_from, expires_at, status, chain_status
       ) VALUES ($1, $2, $3, $4, 'testnet', $5, $6, $7, $8, $9, $10::jsonb, $11, $12, 'ACTIVE', 'PENDING')
       RETURNING *`,
      [
        body.policyIdHex.toLowerCase(),
        agent.id,
        agent.agent_id_hex,
        request.authUser!.id,
        config.contracts.policyManager,
        agent.owner_public_key,
        body.allowedAsset,
        body.maxPerTx,
        body.maxCumulative,
        JSON.stringify(body.allowedCounterparties),
        body.validFrom,
        body.expiresAt,
      ]
    );
    return reply.status(201).send({ ok: true, data: inserted.rows[0] });
  });

  app.get('/api/v1/agents/:id/policies', async (request) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.policies : '*';
    const rows = (await pool.query(`SELECT ${cols} FROM policies WHERE agent_id = $1 ORDER BY created_at DESC`, [id])).rows;
    return { ok: true, data: rows };
  });

  app.get('/api/v1/policies/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const res = await pool.query('SELECT * FROM policies WHERE id = $1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Policy not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  app.patch('/api/v1/policies/:id', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        maxPerTx: PositiveIntStr,
        maxCumulative: PositiveIntStr,
        expiresAt: z.string().datetime(),
      })
      .parse(request.body);

    if (BigInt(body.maxPerTx) > BigInt(body.maxCumulative)) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'INVALID_LIMITS', message: 'maxPerTx cannot exceed maxCumulative' },
      });
    }

    const existing = await pool.query<{ user_id: string | null; status: string }>(
      'SELECT user_id, status FROM policies WHERE id = $1',
      [id]
    );
    if (existing.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Policy not found' } });
    }
    if (existing.rows[0].user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ ok: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    }
    if (existing.rows[0].status === 'REVOKED') {
      return reply.status(409).send({ ok: false, error: { code: 'POLICY_REVOKED', message: 'Revoked policy cannot be modified' } });
    }

    const updated = await pool.query(
      `UPDATE policies SET max_per_tx = $1, max_cumulative = $2, expires_at = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [body.maxPerTx, body.maxCumulative, body.expiresAt, id]
    );
    return { ok: true, data: updated.rows[0] };
  });

  app.post('/api/v1/policies/:id/revoke', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const existing = await pool.query<{ user_id: string | null }>('SELECT user_id FROM policies WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Policy not found' } });
    }
    if (existing.rows[0].user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ ok: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    }
    const updated = await pool.query(
      `UPDATE policies SET status = 'REVOKED', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    return { ok: true, data: updated.rows[0] };
  });

  app.post('/api/v1/policies/:id/check', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const body = z
      .object({
        asset: StellarAssetOrContract,
        counterparty: StellarPublicKey,
        amount: PositiveIntStr,
      })
      .parse(request.body);

    const res = await pool.query<{
      status: string;
      allowed_asset: string;
      max_per_tx: string;
      max_cumulative: string;
      spent_amount: string;
      reserved_amount: string;
      allowed_counterparties: string[];
      valid_from: Date;
      expires_at: Date;
    }>('SELECT * FROM policies WHERE id = $1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Policy not found' } });
    }
    const p = res.rows[0];
    const now = Date.now();
    const amount = BigInt(body.amount);
    const reasons: string[] = [];
    if (p.status !== 'ACTIVE') reasons.push(`POLICY_${p.status}`);
    if (now < new Date(p.valid_from).getTime()) reasons.push('POLICY_NOT_YET_ACTIVE');
    if (now >= new Date(p.expires_at).getTime()) reasons.push('POLICY_EXPIRED');
    if (p.allowed_asset !== body.asset) reasons.push('ASSET_NOT_ALLOWED');
    if (p.allowed_counterparties.length > 0 && !p.allowed_counterparties.includes(body.counterparty)) {
      reasons.push('COUNTERPARTY_NOT_ALLOWED');
    }
    if (amount > BigInt(p.max_per_tx)) reasons.push('EXCEEDS_PER_TX_LIMIT');
    if (BigInt(p.spent_amount) + BigInt(p.reserved_amount) + amount > BigInt(p.max_cumulative)) {
      reasons.push('EXCEEDS_CUMULATIVE_LIMIT');
    }
    return {
      ok: true,
      data: {
        allowed: reasons.length === 0,
        reasons,
        authoritativeNote: 'Final financial enforcement is executed on-chain by PolicyManager.',
      },
    };
  });

  // ===========================================================================
  // AGREEMENTS & ESCROW ENDPOINTS
  // ===========================================================================
  app.post('/api/v1/agreements', { preHandler: requireAuth }, async (request, reply) =>
    withIdempotency(request, reply, async () => {
      const body = z
        .object({
          agreementIdHex: Hex64,
          buyerAgentHex: Hex64,
          providerAgentHex: Hex64,
          buyerOwner: StellarPublicKey,
          providerOwner: StellarPublicKey,
          arbitrator: StellarPublicKey,
          paymentAsset: StellarAssetOrContract,
          paymentAmount: PositiveIntStr,
          taskDescriptionHash: Hex64,
          acceptanceCriteriaHash: Hex64,
          deadline: z.string().datetime(),
        })
        .parse(request.body);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const agRes = await client.query(
          `INSERT INTO agreements (
             agreement_id_hex, user_id, network, contract_id, buyer_agent_hex, provider_agent_hex,
             buyer_owner, provider_owner, arbitrator, payment_asset, payment_amount,
             task_description_hash, acceptance_criteria_hash, deadline, state, chain_status
           ) VALUES ($1,$2,'testnet',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'CREATED','PENDING')
           RETURNING *`,
          [
            body.agreementIdHex.toLowerCase(),
            request.authUser!.id,
            config.contracts.trustEscrow,
            body.buyerAgentHex.toLowerCase(),
            body.providerAgentHex.toLowerCase(),
            body.buyerOwner,
            body.providerOwner,
            body.arbitrator,
            body.paymentAsset,
            body.paymentAmount,
            body.taskDescriptionHash.toLowerCase(),
            body.acceptanceCriteriaHash.toLowerCase(),
            body.deadline,
          ]
        );
        const agreement = agRes.rows[0];
        const escRes = await client.query(
          `INSERT INTO escrows (agreement_id, network, contract_id, payment_asset, state)
           VALUES ($1, 'testnet', $2, $3, 'CREATED') RETURNING *`,
          [agreement.id, config.contracts.trustEscrow, body.paymentAsset]
        );
        const txRes = await client.query(
          `INSERT INTO transactions (
             network, contract_id, method, source_public_key, user_id,
             entity_type, entity_id, status
           ) VALUES ('testnet', $1, 'create_agreement', $2, $3, 'agreement', $4, 'AWAITING_SIGNATURE')
           RETURNING id, status, contract_id, method`,
          [config.contracts.trustEscrow, body.buyerOwner, request.authUser!.id, agreement.id]
        );
        await client.query('COMMIT');
        return {
          status: 201,
          body: { ok: true, data: { agreement, escrow: escRes.rows[0], transaction: txRes.rows[0] } },
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    })
  );

  app.get('/api/v1/agreements', async (request) => {
    const query = PaginationSchema.extend({
      state: z.string().optional(),
    }).parse(request.query);
    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.agreements : '*';
    const rows = query.state
      ? (
          await pool.query(
            `SELECT ${cols} FROM agreements WHERE state = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
            [query.state, query.limit, query.offset]
          )
        ).rows
      : (
          await pool.query(`SELECT ${cols} FROM agreements ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [
            query.limit,
            query.offset,
          ])
        ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/agreements/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const res = await pool.query('SELECT * FROM agreements WHERE id = $1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agreement not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  // Agreement lifecycle intent endpoints (create AWAITING_SIGNATURE tx records; never fake CONFIRMED)
  const lifecycleActions: Array<{ path: string; method: string }> = [
    { path: 'fund', method: 'fund_escrow' },
    { path: 'start', method: 'start_execution' },
    { path: 'evidence', method: 'submit_evidence' },
    { path: 'approve', method: 'approve_delivery' },
    { path: 'dispute', method: 'raise_dispute' },
    { path: 'resolve', method: 'resolve_dispute' },
  ];

  for (const action of lifecycleActions) {
    app.post(
      `/api/v1/agreements/:id/${action.path}`,
      { preHandler: requireAuth },
      async (request, reply) => {
        const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
        const ag = await pool.query<{ id: string; user_id: string | null; buyer_owner: string }>(
          'SELECT id, user_id, buyer_owner FROM agreements WHERE id = $1',
          [id]
        );
        if (ag.rows.length === 0) {
          return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Agreement not found' } });
        }
        if (ag.rows[0].user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
          return reply.status(403).send({ ok: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } });
        }

        const txRes = await pool.query(
          `INSERT INTO transactions (
             network, contract_id, method, source_public_key, user_id,
             entity_type, entity_id, status
           ) VALUES ('testnet', $1, $2, $3, $4, 'agreement', $5, 'AWAITING_SIGNATURE')
           RETURNING *`,
          [config.contracts.trustEscrow, action.method, ag.rows[0].buyer_owner, request.authUser!.id, id]
        );
        return reply.status(202).send({
          ok: true,
          data: {
            transaction: txRes.rows[0],
            note: 'Transaction intent created in AWAITING_SIGNATURE state; on-chain confirmation is required via Stellar Testnet.',
          },
        });
      }
    );
  }

  app.get('/api/v1/escrows/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const res = await pool.query('SELECT * FROM escrows WHERE id = $1 OR agreement_id = $1 LIMIT 1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Escrow not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  app.get('/api/v1/escrows/:id/history', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const esc = await pool.query<{ agreement_id: string }>(
      'SELECT agreement_id FROM escrows WHERE id = $1 OR agreement_id = $1 LIMIT 1',
      [id]
    );
    if (esc.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Escrow not found' } });
    }
    const txs = await pool.query(
      `SELECT * FROM transactions WHERE entity_type = 'agreement' AND entity_id = $1 ORDER BY created_at DESC`,
      [esc.rows[0].agreement_id]
    );
    const events = await pool.query(
      `SELECT * FROM contract_events WHERE contract_id = $1 ORDER BY ledger_sequence DESC LIMIT 50`,
      [config.contracts.trustEscrow]
    );
    return { ok: true, data: { transactions: txs.rows, contractEvents: events.rows } };
  });

  // ===========================================================================
  // BLOCKCHAIN ENDPOINTS
  // ===========================================================================
  app.get('/api/v1/network', async () => {
    const [health, network] = await Promise.all([stellar.getHealth(), stellar.getNetwork()]);
    return {
      ok: true,
      data: {
        network: config.stellarNetwork,
        rpcUrl: config.stellarRpcUrl,
        status: health.status,
        latestLedger: health.latestLedger,
        protocolVersion: network.protocolVersion,
        passphrase: network.passphrase,
        nativeXlmSacContractId: stellar.getNativeAssetContractId(),
      },
    };
  });

  app.get('/api/v1/contracts', async () => ({
    ok: true,
    data: {
      network: config.stellarNetwork,
      contracts: config.contracts,
      deferred: {},
    },
  }));

  app.get('/api/v1/transactions', async (request) => {
    const query = PaginationSchema.parse(request.query);
    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.transactions : '*';
    const rows = (
      await pool.query(`SELECT ${cols} FROM transactions ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [
        query.limit,
        query.offset,
      ])
    ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/transactions/:hash', async (request) => {
    const { hash } = z.object({ hash: Hex64 }).parse(request.params);
    const verified = await stellar.verifyTransaction(hash.toLowerCase());
    const safeReturn =
      verified.returnValue !== undefined
        ? JSON.parse(
            JSON.stringify(verified.returnValue, (_k, v: unknown) =>
              typeof v === 'bigint'
                ? v.toString()
                : v instanceof Uint8Array
                  ? Buffer.from(v).toString('hex')
                  : v
            )
          )
        : undefined;
    return { ok: true, data: { ...verified, returnValue: safeReturn } };
  });

  app.get('/api/v1/events', async (request) => {
    const query = PaginationSchema.extend({
      contractName: z.string().optional(),
      eventType: z.string().optional(),
    }).parse(request.query);

    const conditions: string[] = [];
    const values: unknown[] = [];
    if (query.contractName) {
      values.push(query.contractName);
      conditions.push(`contract_name = $${values.length}`);
    }
    if (query.eventType) {
      values.push(query.eventType);
      conditions.push(`event_type = $${values.length}`);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    values.push(query.limit, query.offset);

    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.contract_events : '*';
    const rows = (
      await pool.query(
        `SELECT ${cols} FROM contract_events ${whereClause}
         ORDER BY ledger_sequence DESC, indexed_at DESC
         LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values
      )
    ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/events/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const res = await pool.query('SELECT * FROM contract_events WHERE id = $1', [id]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Event not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  // ===========================================================================
  // PHASE 4: AGENT RUNTIME & EVIDENCE VERIFICATION ENDPOINTS
  // ===========================================================================
  app.post('/api/v1/evidence/verify', async (request) => {
    const body = z
      .object({
        envelope: z.record(z.unknown()),
        expected: z.object({
          agreementIdHex: Hex64,
          taskId: z.string().min(1).max(128),
          providerAgentIdHex: Hex64,
          trustedPublicKey: StellarPublicKey,
          expectedKeyCommitmentHex: Hex64,
          expectedKeyVersion: z.number().int().min(1),
        }),
      })
      .parse(request.body);

    const verification = verifySignedEvidence(
      body.envelope as unknown as SignedEvidenceEnvelope,
      body.expected
    );
    return { ok: true, data: verification };
  });

  app.get('/api/v1/agent-runtime/demo-evidence', async () => {
    const candidates = [
      resolve(process.cwd(), 'deployments/testnet/phase4-demo-evidence.json'),
      resolve(process.cwd(), '../../deployments/testnet/phase4-demo-evidence.json'),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        const parsed = JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
        return {
          ok: true,
          available: true,
          data: judgeMode ? sanitizePhase4EvidenceForJudge(parsed) : parsed,
        };
      }
    }
    return { ok: true, available: false, data: null };
  });

  // ===========================================================================
  // PHASE 5: ADVANCED CRYPTOGRAPHY & PROOFVERIFIER ENDPOINTS
  // ===========================================================================
  app.get('/api/v1/crypto/capabilities', async () => ({
    ok: true,
    data: {
      network: config.stellarNetwork,
      protocolVersion: 30,
      algorithms: [
        {
          id: 'SHA-256',
          status: 'AVAILABLE',
          hostVerified: true,
          contractVerified: true,
          hostFunction: 'env.crypto().sha256',
        },
        {
          id: 'Ed25519',
          status: 'AVAILABLE',
          hostVerified: true,
          contractVerified: true,
          hostFunction: 'env.crypto().ed25519_verify',
        },
        {
          id: 'ML-DSA-44',
          standard: 'NIST FIPS 204',
          status: 'AVAILABLE',
          hostVerified: true,
          contractVerified: true,
          hostFunction: 'env.crypto().ml_dsa_44_verify',
          publicKeyBytes: 1312,
          signatureBytes: 2420,
        },
        {
          id: 'Groth16-BN254',
          circuitId: 'policy-limit-groth16-bn254-v1',
          status: 'AVAILABLE',
          hostVerified: true,
          contractVerified: true,
          hostFunction: 'env.crypto().bn254().pairing_check',
          proofBytes: 256,
          setupModel: 'Circuit-specific trusted setup (demonstration seed)',
        },
      ],
    },
  }));

  app.get('/api/v1/crypto/proof-verifier/evidence', async () => {
    const candidates = [
      resolve(process.cwd(), 'deployments/testnet/proof-verifier-evidence.json'),
      resolve(process.cwd(), '../../deployments/testnet/proof-verifier-evidence.json'),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        return { ok: true, available: true, data: JSON.parse(readFileSync(p, 'utf8')) };
      }
    }
    return { ok: true, available: false, data: null };
  });

  // ===========================================================================
  // PHASE 6: AGENTIC PAYMENTS — x402 V2, MPP & VERIFIABLE PAYMENT RECEIPTS
  // ===========================================================================
  app.get('/api/v1/x402/supported', async () => {
    if (facilitator) {
      return {
        ok: true,
        facilitatorConfigured: true,
        data: facilitator.getSupported(),
      };
    }
    return {
      ok: true,
      facilitatorConfigured: false,
      data: {
        x402Version: X402_VERSION,
        kinds: [
          {
            x402Version: X402_VERSION,
            scheme: X402_SCHEME_EXACT,
            network: 'stellar:testnet',
            extra: { areFeesSponsored: true },
          },
        ],
        assets: Array.from(ALLOWED_TESTNET_ASSETS),
        rpcUrl: config.stellarRpcUrl,
      },
    };
  });

  app.get('/api/v1/mpp/capabilities', async () => ({
    ok: true,
    data: mppAdapter.getCapabilities(),
  }));

  app.get('/api/v1/payments/protocols', async () => ({
    ok: true,
    data: {
      network: 'stellar:testnet',
      protocols: [
        {
          id: 'x402',
          version: 2,
          status: 'LIVE_TESTNET',
          sdk: '@x402/stellar@2.34.0',
          headers: ['PAYMENT-REQUIRED', 'PAYMENT-SIGNATURE', 'PAYMENT-RESPONSE'],
          facilitatorConfigured: Boolean(facilitator),
          assets: Array.from(ALLOWED_TESTNET_ASSETS),
        },
        {
          id: 'mpp',
          version: 'draft-ietf-httpauth-payment',
          status: 'COMPATIBILITY_ADAPTER_ONLY',
          stellarMethodSupported: false,
          headers: ['WWW-Authenticate: Payment', 'Authorization: Payment', 'Payment-Receipt'],
          note: mppAdapter.getCapabilities().note,
        },
      ],
    },
  }));

  app.get('/api/v1/paid/research-package/:topic', async (request, reply) => {
    const { topic } = z
      .object({
        topic: z
          .string()
          .regex(/^[a-zA-Z0-9._-]{2,80}$/, 'Topic must be 2-80 alphanumeric, dot, underscore, or hyphen characters'),
      })
      .parse(request.params);

    const resourcePath = `/api/v1/paid/research-package/${topic}`;
    const feePayer = facilitator?.getSupported().signers['stellar:testnet']?.[0];
    const paymentRequired = buildX402PaymentRequired({
      resourceUrl: resourcePath,
      description: `DataAgent deterministic synthetic research package for topic "${topic}"`,
      payTo: config.payment.payToPublicKey,
      amountStroops: config.payment.paymentAmountAtomic,
      assetContract: config.payment.paymentAssetContractId,
      maxTimeoutSeconds: config.payment.maxTimeoutSeconds,
      feePayer,
    });
    const requirements = paymentRequired.accepts[0];
    const encodedRequired = encodeBase64Json(paymentRequired);

    const rawSigHeader = request.headers['payment-signature'];
    const signatureHeader =
      typeof rawSigHeader === 'string' && rawSigHeader.trim().length > 0 ? rawSigHeader.trim() : null;

    if (!signatureHeader) {
      reply.header('PAYMENT-REQUIRED', encodedRequired);
      return reply.status(402).send({
        ok: false,
        error: {
          code: 'PAYMENT_REQUIRED',
          message: 'Valid x402 V2 Stellar Testnet payment authorization required',
        },
        paymentRequired,
        correlationId: request.correlationId,
      });
    }

    // Parse & strictly validate PAYMENT-SIGNATURE payload
    let paymentPayload: {
      x402Version?: number;
      accepted?: {
        scheme?: string;
        network?: string;
        asset?: string;
        amount?: string;
        payTo?: string;
      };
      payload?: Record<string, unknown>;
    };
    try {
      paymentPayload = decodeBase64Json(signatureHeader);
    } catch {
      reply.header('PAYMENT-REQUIRED', encodedRequired);
      return reply.status(402).send({
        ok: false,
        error: { code: 'MALFORMED_PAYMENT_SIGNATURE', message: 'Invalid Base64 JSON in PAYMENT-SIGNATURE header' },
        correlationId: request.correlationId,
      });
    }

    if (
      paymentPayload.x402Version !== X402_VERSION ||
      paymentPayload.accepted?.scheme !== X402_SCHEME_EXACT ||
      paymentPayload.accepted?.network !== 'stellar:testnet' ||
      paymentPayload.accepted?.asset !== requirements.asset ||
      paymentPayload.accepted?.amount !== requirements.amount ||
      paymentPayload.accepted?.payTo !== requirements.payTo
    ) {
      reply.header('PAYMENT-REQUIRED', encodedRequired);
      return reply.status(402).send({
        ok: false,
        error: {
          code: 'PAYMENT_REQUIREMENTS_MISMATCH',
          message: 'Submitted payment payload does not match required x402 V2 Stellar Testnet parameters',
        },
        correlationId: request.correlationId,
      });
    }

    // Replay protection: deterministic hash of the exact submitted PAYMENT-SIGNATURE
    const payloadHash = sha256Hex(signatureHeader);
    const paymentId = `pay_${payloadHash.slice(0, 32)}`;

    if (inFlightPaymentPayloads.has(payloadHash)) {
      return reply.status(409).send({
        ok: false,
        error: {
          code: 'PAYMENT_REPLAY_IN_FLIGHT',
          message: 'Identical x402 payment payload is already being settled',
        },
        correlationId: request.correlationId,
      });
    }

    const existingIntent = await pool.query<{ status: string; tx_hash: string | null }>(
      'SELECT status, tx_hash FROM payment_intents WHERE payment_id = $1 LIMIT 1',
      [paymentId]
    );
    if (existingIntent.rows.length > 0) {
      return reply.status(409).send({
        ok: false,
        error: {
          code: 'PAYMENT_REPLAY_DETECTED',
          message: 'This x402 payment payload has already been consumed and cannot be replayed',
        },
        correlationId: request.correlationId,
      });
    }

    if (!facilitator) {
      return reply.status(503).send({
        ok: false,
        error: {
          code: 'FACILITATOR_UNAVAILABLE',
          message: 'Stellar Testnet x402 facilitator is not configured on this API instance',
        },
        correlationId: request.correlationId,
      });
    }

    inFlightPaymentPayloads.add(payloadHash);
    try {
      const tVerifyStart = Date.now();
      const verifyResult = await facilitator.verify(paymentPayload as never, requirements);
      const verifyMs = Date.now() - tVerifyStart;

      if (!verifyResult.isValid) {
        reply.header('PAYMENT-REQUIRED', encodedRequired);
        return reply.status(402).send({
          ok: false,
          error: {
            code: 'PAYMENT_VERIFICATION_FAILED',
            message: verifyResult.invalidMessage ?? verifyResult.invalidReason ?? 'Payment verification failed',
            reason: verifyResult.invalidReason,
          },
          correlationId: request.correlationId,
        });
      }

      const tSettleStart = Date.now();
      const settleResult = await facilitator.settle(paymentPayload as never, requirements);
      const settleMs = Date.now() - tSettleStart;

      if (!settleResult.success || !settleResult.transaction) {
        reply.header('PAYMENT-REQUIRED', encodedRequired);
        return reply.status(402).send({
          ok: false,
          error: {
            code: 'PAYMENT_SETTLEMENT_FAILED',
            message: settleResult.errorMessage ?? settleResult.errorReason ?? 'Stellar Testnet settlement failed',
            reason: settleResult.errorReason,
          },
          correlationId: request.correlationId,
        });
      }

      const tConfirmStart = Date.now();
      const receipt = await issueAndPersistVerifiedReceipt({
        pool,
        stellarClient: stellar,
        paymentId,
        payerAddress: settleResult.payer ?? verifyResult.payer ?? 'UNKNOWN_PAYER',
        payeeAddress: requirements.payTo,
        assetContract: requirements.asset,
        amount: requirements.amount,
        transactionHash: settleResult.transaction,
        resourceId: resourcePath,
        challengeId: payloadHash.slice(0, 24),
        requirements,
        settlementResponse: settleResult,
      });
      const confirmMs = Date.now() - tConfirmStart;

      const deterministicRecords = [
        {
          index: 1,
          metric: 'soroban_protocol_version',
          value: 30,
          source: 'SYNTHETIC_TEST_DATA',
        },
        {
          index: 2,
          metric: 'x402_settlement_asset',
          value: config.payment.paymentAssetSymbol,
          contractId: requirements.asset,
          source: 'SYNTHETIC_TEST_DATA',
        },
        {
          index: 3,
          metric: 'topic_focus',
          value: topic,
          source: 'SYNTHETIC_TEST_DATA',
        },
      ];
      const contentHash = sha256Hex(JSON.stringify({ topic, records: deterministicRecords }));

      const researchPackage = {
        schemaVersion: '1.0',
        dataClassification: 'SYNTHETIC_TEST_DATA',
        topic,
        providerPublicKey: requirements.payTo,
        contentHash,
        records: deterministicRecords,
        deliveredAt: new Date().toISOString(),
      };

      const paymentResponseHeader = encodeBase64Json({
        success: true,
        transaction: receipt.transactionHash,
        network: receipt.network,
        payer: receipt.payerAddress,
        receiptId: receipt.receiptId,
        ledger: receipt.ledger,
      });
      reply.header('PAYMENT-RESPONSE', paymentResponseHeader);

      return reply.status(200).send({
        ok: true,
        data: {
          resource: researchPackage,
          receipt,
          timings: {
            verifyMs,
            settleMs,
            confirmAndPersistMs: confirmMs,
          },
        },
      });
    } finally {
      inFlightPaymentPayloads.delete(payloadHash);
    }
  });

  app.get('/api/v1/payments/receipts', async (request) => {
    const query = PaginationSchema.parse(request.query);
    const cols = judgeMode ? JUDGE_PUBLIC_COLUMNS.payment_receipts : '*';
    const rows = (
      await pool.query(
        `SELECT ${cols} FROM payment_receipts ORDER BY confirmed_at DESC LIMIT $1 OFFSET $2`,
        [query.limit, query.offset]
      )
    ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/payments/receipts/:receiptId', async (request, reply) => {
    const { receiptId } = z.object({ receiptId: z.string().min(4).max(128) }).parse(request.params);
    const res = await pool.query('SELECT * FROM payment_receipts WHERE receipt_id = $1 LIMIT 1', [receiptId]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Payment receipt not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  app.get('/api/v1/payments/intents', async (request) => {
    const query = PaginationSchema.parse(request.query);
    const rows = (
      await pool.query(
        'SELECT * FROM payment_intents ORDER BY created_at DESC LIMIT $1 OFFSET $2',
        [query.limit, query.offset]
      )
    ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/payments/demo-evidence', async () => {
    const candidates = [
      resolve(process.cwd(), 'deployments/testnet/phase6-payment-evidence.json'),
      resolve(process.cwd(), '../../deployments/testnet/phase6-payment-evidence.json'),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        return { ok: true, available: true, data: JSON.parse(readFileSync(p, 'utf8')) };
      }
    }
    return { ok: true, available: false, data: null };
  });

  // ===========================================================================
  // PHASE 7: REPUTATION REGISTRY, VERIFIABLE AGENT HISTORY & TRUST SCORING
  // ===========================================================================
  async function loadAgentReputationInputs(agentIdHex: string): Promise<ReputationRecordInput[]> {
    const rows = (
      await pool.query<{
        record_id_hex: string;
        agent_id_hex: string;
        counterparty_id_hex: string | null;
        source_type: ReputationRecordInput['sourceType'];
        source_id_hex: string;
        outcome: ReputationRecordInput['outcome'];
        evidence_hash_hex: string;
        amount_stroops: string;
        issuer_address: string;
        ledger_sequence: string;
        verification_status: ReputationRecordInput['verificationStatus'];
        superseded_by_record_id: string | null;
      }>(
        `SELECT record_id_hex, agent_id_hex, counterparty_id_hex, source_type, source_id_hex,
                outcome, evidence_hash_hex, amount_stroops, issuer_address, ledger_sequence,
                verification_status, superseded_by_record_id
         FROM reputation_records
         WHERE agent_id_hex = $1
         ORDER BY ledger_sequence DESC`,
        [agentIdHex.toLowerCase()]
      )
    ).rows;
    return rows.map((r) => ({
      recordIdHex: r.record_id_hex,
      agentIdHex: r.agent_id_hex,
      counterpartyIdHex: r.counterparty_id_hex,
      sourceType: r.source_type,
      sourceIdHex: r.source_id_hex,
      outcome: r.outcome,
      evidenceHashHex: r.evidence_hash_hex,
      amountStroops: BigInt(r.amount_stroops),
      issuerAddress: r.issuer_address,
      ledgerSequence: Number(r.ledger_sequence),
      verificationStatus: r.verification_status,
      supersededByRecordId: r.superseded_by_record_id,
    }));
  }

  app.get('/api/v1/reputation/score-methodology', async () => ({
    ok: true,
    data: {
      scoreVersion: REPUTATION_SCORE_VERSION,
      authoritativeLayer: 'Stellar Testnet ReputationRegistry Soroban Contract',
      scoringLayer: 'Off-chain deterministic calculation (basis points 0..=10000)',
      weights: {
        completionReliability: 30,
        settlementReliability: 25,
        evidenceIntegrity: 20,
        disputeResolution: 15,
        counterpartyDiversity: 10,
      },
      confidenceTiers: {
        INSUFFICIENT_HISTORY: '0 verified records (0% confidence weight)',
        LOW_CONFIDENCE: '1-2 verified records (35% weight -> max 67.5% dampened composite)',
        MODERATE_CONFIDENCE: '3-9 verified records (70% weight -> max 85.0% dampened composite)',
        HIGH_CONFIDENCE: '>=10 verified records and >=3 unique counterparties (100% weight)',
      },
      antiSybilRules: [
        'Excludes unconfirmed, superseded, duplicate-source, and self-rated records',
        'Flags >=80% single-counterparty concentration when records >= 4',
        'Flags repeated micro-value settlements (<0.01 XLM average) when economic records >= 5',
        'Flags circular/reciprocal counterparty loops (>=3 reciprocal edges)',
        'Never auto-assigns VERIFIED_VIOLATION without authorized evidence-backed review',
      ],
      disclaimer:
        'Reputation scores are versioned off-chain metrics derived from verifiable on-chain records and are not an objective guarantee of future agent behavior.',
    },
  }));

  app.get('/api/v1/reputation/health', async () => {
    const [recCount, issuerCount] = await Promise.all([
      pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM reputation_records'),
      pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM reputation_issuers'),
    ]);
    return {
      ok: true,
      data: {
        network: config.stellarNetwork,
        contractId: config.contracts.reputationRegistry,
        scoreVersion: REPUTATION_SCORE_VERSION,
        indexedRecords: Number(recCount.rows[0]?.count ?? 0),
        indexedIssuers: Number(issuerCount.rows[0]?.count ?? 0),
      },
    };
  });

  app.get('/api/v1/reputation/issuers', async () => {
    const rows = (await pool.query('SELECT * FROM reputation_issuers ORDER BY created_at DESC')).rows;
    return { ok: true, data: rows };
  });

  app.get('/api/v1/reputation/agents/:agentId', async (request) => {
    const { agentId } = z.object({ agentId: Hex64 }).parse(request.params);
    const records = await loadAgentReputationInputs(agentId);
    const score = computeReputationScore(agentId, records);
    return {
      ok: true,
      data: {
        agentIdHex: agentId.toLowerCase(),
        contractId: config.contracts.reputationRegistry,
        score,
      },
    };
  });

  app.get('/api/v1/reputation/agents/:agentId/score', async (request) => {
    const { agentId } = z.object({ agentId: Hex64 }).parse(request.params);
    const records = await loadAgentReputationInputs(agentId);
    return { ok: true, data: computeReputationScore(agentId, records) };
  });

  app.get('/api/v1/reputation/agents/:agentId/records', async (request) => {
    const { agentId } = z.object({ agentId: Hex64 }).parse(request.params);
    const query = PaginationSchema.parse(request.query);
    const rows = (
      await pool.query(
        `SELECT * FROM reputation_records WHERE agent_id_hex = $1
         ORDER BY ledger_sequence DESC LIMIT $2 OFFSET $3`,
        [agentId.toLowerCase(), query.limit, query.offset]
      )
    ).rows;
    return { ok: true, data: rows, pagination: { limit: query.limit, offset: query.offset } };
  });

  app.get('/api/v1/reputation/agents/:agentId/history', async (request) => {
    const { agentId } = z.object({ agentId: Hex64 }).parse(request.params);
    const query = PaginationSchema.parse(request.query);
    const repRecords = (
      await pool.query(
        `SELECT record_id_hex, source_type, outcome, amount_stroops, evidence_hash_hex, tx_hash, ledger_sequence, created_at
         FROM reputation_records WHERE agent_id_hex = $1
         ORDER BY ledger_sequence DESC LIMIT $2 OFFSET $3`,
        [agentId.toLowerCase(), query.limit, query.offset]
      )
    ).rows;
    const contractEvents = (
      await pool.query(
        `SELECT id, contract_name, event_type, tx_hash, ledger_sequence, indexed_at
         FROM contract_events WHERE contract_id = $1
         ORDER BY ledger_sequence DESC LIMIT $2`,
        [config.contracts.reputationRegistry, query.limit]
      )
    ).rows;
    return {
      ok: true,
      data: {
        agentIdHex: agentId.toLowerCase(),
        reputationRecords: repRecords,
        contractEvents,
      },
    };
  });

  app.get('/api/v1/reputation/records/:recordId', async (request, reply) => {
    const { recordId } = z.object({ recordId: Hex64 }).parse(request.params);
    const res = await pool.query('SELECT * FROM reputation_records WHERE record_id_hex = $1 LIMIT 1', [
      recordId.toLowerCase(),
    ]);
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Reputation record not found' } });
    }
    return { ok: true, data: res.rows[0] };
  });

  app.get('/api/v1/reputation/records/:recordId/verify', async (request, reply) => {
    const { recordId } = z.object({ recordId: Hex64 }).parse(request.params);
    const res = await pool.query<{ tx_hash: string; ledger_sequence: string; agent_id_hex: string }>(
      'SELECT tx_hash, ledger_sequence, agent_id_hex FROM reputation_records WHERE record_id_hex = $1 LIMIT 1',
      [recordId.toLowerCase()]
    );
    if (res.rows.length === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Reputation record not found' } });
    }
    const rpcVerified = await stellar.verifyTransaction(res.rows[0].tx_hash);
    return {
      ok: true,
      data: {
        recordIdHex: recordId.toLowerCase(),
        agentIdHex: res.rows[0].agent_id_hex,
        txHash: res.rows[0].tx_hash,
        rpcStatus: rpcVerified.status,
        ledger: rpcVerified.ledger,
        explorerUrl: rpcVerified.explorerUrl,
        verifiedOnChain: rpcVerified.status === 'SUCCESS',
      },
    };
  });

  app.get('/api/v1/reputation/leaderboard', async (request) => {
    const query = PaginationSchema.extend({
      minRecords: z.coerce.number().int().min(1).max(100).default(1),
    }).parse(request.query);
    const agentRows = (
      await pool.query<{ agent_id_hex: string }>(
        `SELECT DISTINCT agent_id_hex FROM reputation_records WHERE verification_status = 'CONFIRMED'`
      )
    ).rows;
    const scored = [];
    for (const row of agentRows) {
      const inputs = await loadAgentReputationInputs(row.agent_id_hex);
      const score = computeReputationScore(row.agent_id_hex, inputs);
      if (score.verifiedRecordCount >= query.minRecords) {
        scored.push(score);
      }
    }
    scored.sort((a, b) => b.compositeScoreBps - a.compositeScoreBps || b.verifiedRecordCount - a.verifiedRecordCount);
    return {
      ok: true,
      scoreVersion: REPUTATION_SCORE_VERSION,
      minRecordsFilter: query.minRecords,
      data: scored.slice(query.offset, query.offset + query.limit),
    };
  });

  app.get('/api/v1/reputation/analytics', async () => {
    const [totals, flags] = await Promise.all([
      pool.query<{
        total_records: string;
        unique_agents: string;
        completions: string;
        settlements: string;
        disputes: string;
      }>(
        `SELECT
           COUNT(*)::text AS total_records,
           COUNT(DISTINCT agent_id_hex)::text AS unique_agents,
           COUNT(*) FILTER (WHERE outcome = 'COMPLETED')::text AS completions,
           COUNT(*) FILTER (WHERE outcome = 'SETTLED')::text AS settlements,
           COUNT(*) FILTER (WHERE source_type = 'DISPUTE_RESOLUTION')::text AS disputes
         FROM reputation_records WHERE verification_status = 'CONFIRMED'`
      ),
      pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM reputation_flags WHERE classification IN ('SUSPICIOUS_PATTERN','UNDER_REVIEW')`
      ),
    ]);
    return {
      ok: true,
      data: {
        contractId: config.contracts.reputationRegistry,
        scoreVersion: REPUTATION_SCORE_VERSION,
        totalVerifiedRecords: Number(totals.rows[0]?.total_records ?? 0),
        agentsWithVerifiedReputation: Number(totals.rows[0]?.unique_agents ?? 0),
        totalCompletions: Number(totals.rows[0]?.completions ?? 0),
        totalSettlements: Number(totals.rows[0]?.settlements ?? 0),
        totalDisputeRecords: Number(totals.rows[0]?.disputes ?? 0),
        suspiciousPatternsUnderReview: Number(flags.rows[0]?.count ?? 0),
      },
    };
  });

  app.get('/api/v1/reputation/demo-evidence', async () => {
    const candidates = [
      resolve(process.cwd(), 'deployments/testnet/phase7-reputation-evidence.json'),
      resolve(process.cwd(), '../../deployments/testnet/phase7-reputation-evidence.json'),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        return { ok: true, available: true, data: JSON.parse(readFileSync(p, 'utf8')) };
      }
    }
    return { ok: true, available: false, data: null };
  });

  app.addHook('onClose', async () => {
    await pool.end();
  });

  return { app, pool, stellar, config };
}
