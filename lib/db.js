import { Pool } from "pg";
import crypto from "crypto";

const globalForPg = globalThis;

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}

export async function query(text, params) {
  return pool.query(text, params);
}

export function generateId() {
  return crypto.randomUUID();
}

export default pool;
