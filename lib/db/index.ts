import "server-only";

/**
 * PostgreSQL access layer.
 *
 * The app talks to PostgreSQL through plain SQL (see /migrations for the
 * schema). Everything goes through the helpers below so that:
 *   - a single pooled connection set is shared across HMR reloads,
 *   - connections always run in UTC (instants are stored in UTC; the college
 *     timezone is applied when formatting — see lib/time.ts),
 *   - repositories never need to know about pool lifecycle.
 */
import { Pool, type PoolClient, type QueryResultRow } from "pg";

import { getPgError } from "@/lib/errors";

type GlobalWithPool = typeof globalThis & { __campusVenuePool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and start the database (see README).",
    );
  }

  const pool = new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on("connect", (client) => {
    void client.query("SET TIME ZONE 'UTC'");
  });

  pool.on("error", (error) => {
    console.error("[db] idle client error", error);
  });

  return pool;
}

export function getPool(): Pool {
  const globalWithPool = globalThis as GlobalWithPool;
  if (!globalWithPool.__campusVenuePool) {
    globalWithPool.__campusVenuePool = createPool();
  }
  return globalWithPool.__campusVenuePool;
}

/** Minimal surface shared by the pool and by transaction clients. */
export interface Queryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[],
  ): Promise<T[]>;
  queryOne<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[],
  ): Promise<T | null>;
}

function wrap(client: Pool | PoolClient): Queryable {
  return {
    async query<T extends QueryResultRow>(text: string, params: readonly unknown[] = []) {
      return (await client.query<T>(text, params as unknown[])).rows;
    },
    async queryOne<T extends QueryResultRow>(
      text: string,
      params: readonly unknown[] = [],
    ): Promise<T | null> {
      const result = await client.query<T>(text, params as unknown[]);
      return result.rows[0] ?? null;
    },
  };
}

export const db: Queryable = {
  query: (text, params) => wrap(getPool()).query(text, params),
  queryOne: (text, params) => wrap(getPool()).queryOne(text, params),
};

/**
 * Runs `fn` inside a transaction. Any thrown error rolls the transaction back;
 * PostgreSQL constraint violations are normalised into domain errors
 * (see `translatePgError`) before they propagate.
 */
export async function withTransaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  const tx = wrap(client);
  try {
    await client.query("BEGIN");
    const result = await fn(tx);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[db] rollback failed", rollbackError);
    }
    // Serialisation failures and exclusion violations can be retried by callers.
    const pgError = getPgError(error);
    if (pgError) throw pgError;
    throw error;
  } finally {
    client.release();
  }
}
