#!/usr/bin/env node
/**
 * Database health check.
 *
 *   npm run db:verify
 *
 * Confirms the schema the application assumes really exists: every migration
 * applied, every table and view present, the GiST exclusion constraint that
 * makes double bookings impossible, and the seed fixtures the UI expects.
 *
 * Read-only. Exits with code 1 as soon as a required check fails.
 */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import pg from "pg";

const MIGRATIONS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "migrations",
);

const TABLES = ["users", "sessions", "venues", "venue_images", "bookings", "booking_history"];
const VIEWS = ["venue_primary_images", "venue_overview"];
const INDEXES = ["users_email_lower_key", "venues_slug_key", "venue_images_primary_key"];

export async function verify() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }

  const db = new pg.Client({ connectionString });
  await db.connect();

  const problems = [];
  const notes = [];

  try {
    const { rows: identity } = await db.query(
      "SELECT current_database() AS database, current_user AS owner",
    );
    notes.push(`connected to ${identity[0].database} as ${identity[0].owner}`);

    // 1. migrations ------------------------------------------------------------
    const files = (await readdir(MIGRATIONS_DIR))
      .filter((name) => name.endsWith(".sql"))
      .sort((a, b) => a.localeCompare(b));
    const { rows: ledger } = await db.query(
      "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS present",
    );
    const applied = ledger[0].present
      ? new Set((await db.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name))
      : new Set();
    const pending = files.filter((name) => !applied.has(name));
    if (pending.length > 0) {
      problems.push(`pending migration(s): ${pending.join(", ")} (run npm run db:migrate)`);
    } else {
      notes.push(`${files.length} migration(s) applied, none pending`);
    }

    // 2. relations -------------------------------------------------------------
    const { rows: relations } = await db.query(
      `SELECT c.relname AS name, c.relkind AS kind
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = ANY($1)`,
      [[...TABLES, ...VIEWS]],
    );
    const found = new Map(relations.map((row) => [row.name, row.kind]));
    for (const table of TABLES) {
      if (!found.has(table)) problems.push(`missing table: ${table}`);
    }
    for (const view of VIEWS) {
      if (found.get(view) !== "v") problems.push(`missing view: ${view}`);
    }
    if (problems.length === 0) {
      notes.push(`${TABLES.length} table(s) and ${VIEWS.length} view(s) present`);
    }

    // 3. double-booking guard --------------------------------------------------
    if (found.has("bookings")) {
      const { rows: exclusions } = await db.query(
        `SELECT conname, pg_get_constraintdef(oid) AS definition
           FROM pg_constraint
          WHERE conrelid = 'bookings'::regclass AND contype = 'x'`,
      );
      const overlap = exclusions.find((row) => row.conname === "bookings_no_overlap");
      if (!overlap) {
        problems.push("missing exclusion constraint bookings_no_overlap");
      } else if (!/\bactive_period\b/.test(overlap.definition)) {
        problems.push("bookings_no_overlap does not compare active_period windows");
      } else {
        notes.push("bookings_no_overlap blocks overlapping approved windows");
      }
    }

    // 4. uniqueness indexes ----------------------------------------------------
    const { rows: indexes } = await db.query(
      `SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public' AND indexname = ANY($1)`,
      [INDEXES],
    );
    const indexNames = new Set(indexes.map((row) => row.indexname));
    for (const index of INDEXES) {
      if (!indexNames.has(index)) problems.push(`missing unique index: ${index}`);
    }

    // 5. fixtures --------------------------------------------------------------
    if (problems.length === 0) {
      for (const table of TABLES) {
        const { rows } = await db.query(`SELECT count(*)::int AS count FROM ${table}`);
        notes.push(`${table}: ${rows[0].count} row(s)`);
      }

      const { rows: fixtures } = await db.query(
        `SELECT (SELECT count(*)::int FROM users   WHERE role = 'ADMIN' AND is_active) AS admins,
                (SELECT count(*)::int FROM venues  WHERE is_active)                   AS active_venues,
                (SELECT count(DISTINCT status)::int FROM bookings)                    AS statuses`,
      );
      const { admins, active_venues: activeVenues, statuses } = fixtures[0];
      if (admins === 0) problems.push("no active administrator account (run npm run db:seed)");
      if (activeVenues === 0) problems.push("no active venues (run npm run db:seed)");
      if (statuses < 2) problems.push("seed bookings are missing (run npm run db:seed)");

      const { rows: images } = await db.query(
        "SELECT count(*)::int AS count FROM venue_overview WHERE image_url IS NOT NULL",
      );
      if (images[0].count === 0) {
        problems.push("no venue has a primary image (run npm run assets:venues)");
      } else {
        notes.push(`${images[0].count} venue(s) expose a primary image`);
      }
    }
  } finally {
    await db.end();
  }

  for (const note of notes) console.log(`  · ${note}`);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`✖ ${problem}`);
    throw new Error(`${problems.length} database check(s) failed.`);
  }
  console.log("✔ Database verification passed.");
  return { problems, notes };
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  verify()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("✖ Verification failed:", error.message);
      process.exit(1);
    });
}

