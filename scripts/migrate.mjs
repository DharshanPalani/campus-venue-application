#!/usr/bin/env node
/**
 * Database migration runner.
 *
 *   npm run db:migrate
 *
 * Applies every *.sql file in /migrations that has not been applied yet, in
 * filename order, each inside its own transaction. Applied migrations are
 * tracked in the schema_migrations table, so the runner is idempotent and safe
 * to run on every deploy.
 *
 * Usage from other scripts:
 *   import { migrate } from "./migrate.mjs";
 *   await migrate({ silent: true });
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import pg from "pg";

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  return new pg.Client({ connectionString });
}

export async function migrate({ silent = false, client } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  const ownClient = !client;
  const db = client ?? createClient();
  if (ownClient) await db.connect();

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((name) => name.endsWith(".sql"))
      .sort((a, b) => a.localeCompare(b));

    const applied = new Set(
      (await db.query("SELECT name FROM schema_migrations")).rows.map((row) => row.name),
    );

    const pending = files.filter((name) => !applied.has(name));
    if (pending.length === 0) {
      log("✔ Database is up to date (no pending migrations).");
      return { applied: [] };
    }

    for (const name of pending) {
      const sql = await readFile(path.join(MIGRATIONS_DIR, name), "utf8");
      log(`→ applying ${name}`);
      await db.query("BEGIN");
      try {
        await db.query(sql);
        await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        await db.query("COMMIT");
        log(`  ✔ ${name}`);
      } catch (error) {
        await db.query("ROLLBACK");
        throw new Error(`Migration ${name} failed: ${error.message}`, { cause: error });
      }
    }

    log(`✔ Applied ${pending.length} migration(s).`);
    return { applied: pending };
  } finally {
    if (ownClient) await db.end();
  }
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  migrate()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("✖ Migration failed:", error.message);
      process.exit(1);
    });
}
