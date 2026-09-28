#!/usr/bin/env node
/**
 * Drops the application schema and rebuilds it from the migrations, then
 * re-seeds the development data.
 *
 *   npm run db:reset
 *
 * Destructive: every table in the `public` schema is removed first.
 */
import { pathToFileURL } from "node:url";

import pg from "pg";

import { migrate } from "./migrate.mjs";
import { seed } from "./seed.mjs";

export async function reset() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");

  const db = new pg.Client({ connectionString });
  await db.connect();
  try {
    console.log("→ dropping schema public");
    await db.query("DROP SCHEMA public CASCADE");
    await db.query("CREATE SCHEMA public");
  } finally {
    await db.end();
  }

  await migrate();
  await seed();
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  reset()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("✖ Reset failed:", error.message);
      process.exit(1);
    });
}
