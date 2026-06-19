import { Pool } from "pg";

// Reuse a single pool across hot reloads in dev (Next remounts modules often).
const globalForDb = globalThis as unknown as { maniPool?: Pool };

export const pool =
  globalForDb.maniPool ??
  new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

if (process.env.NODE_ENV !== "production") globalForDb.maniPool = pool;

export async function query<T = unknown>(sql: string, params: unknown[] = []) {
  const res = await pool.query(sql, params);
  return res.rows as T[];
}
