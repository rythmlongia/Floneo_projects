import "server-only";
import { SCHEMA_SQL, seed } from "./schema";

// A tiny query interface shared by node-postgres (production) and PGlite
// (an embedded, in-process PostgreSQL used for local development when no
// DATABASE_URL is set). Both speak real PostgreSQL SQL.
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

interface Driver extends Db {
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

const DATE_OID = 1082;

async function createPgDriver(url: string): Promise<Driver> {
  const pg = await import("pg");
  // Keep DATE columns as plain "YYYY-MM-DD" strings (no timezone shifting).
  pg.types.setTypeParser(DATE_OID, (v: string) => v);
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  });
  return {
    query: (sql, params) => pool.query(sql, params as unknown[]) as never,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({ query: (s, p) => client.query(s, p as unknown[]) as never });
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

async function createPgliteDriver(): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = process.env.PGLITE_DIR ?? "./.data/pglite";
  const { mkdirSync } = await import("node:fs");
  mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir, { parsers: { [DATE_OID]: (v: string) => v } });
  await db.waitReady;
  return {
    query: (sql, params) => db.query(sql, params) as never,
    transaction: (fn) => db.transaction((tx) => fn({ query: (s, p) => tx.query(s, p) as never })),
  };
}

async function init(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.NODE_ENV === "production" && process.env.ALLOW_PGLITE !== "true") {
    throw new Error("DATABASE_URL is not set. Point it at a PostgreSQL database.");
  }
  const driver = url ? await createPgDriver(url) : await createPgliteDriver();
  // Idempotent migration + seed on first use.
  await driver.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock(424242)");
    for (const stmt of SCHEMA_SQL) await tx.query(stmt);
    await seed(tx);
  });
  return driver;
}

const globalForDb = globalThis as unknown as { __dbPromise?: Promise<Driver> };

function driver(): Promise<Driver> {
  if (!globalForDb.__dbPromise) {
    globalForDb.__dbPromise = init().catch((err) => {
      globalForDb.__dbPromise = undefined; // allow retry on next request
      throw err;
    });
  }
  return globalForDb.__dbPromise;
}

export async function query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
  return (await driver()).query<T>(sql, params);
}

export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  return (await driver()).transaction(fn);
}
