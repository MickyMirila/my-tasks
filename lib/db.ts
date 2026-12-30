import { Pool, types, type PoolClient } from "pg";

types.setTypeParser(1082, (v) => v); // DATE stays a plain YYYY-MM-DD string

const holder = globalThis as unknown as { mytasksPool?: Pool; mytasksSchema?: Promise<void> };

function pool() {
  if (!holder.mytasksPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    holder.mytasksPool = new Pool({
      connectionString: url,
      ...(local || /sslmode=/.test(url) ? {} : { ssl: true }),
      max: Number(process.env.PG_POOL_MAX) || 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
    holder.mytasksPool.on("error", (e) => console.error("postgres pool error", e.message));
  }
  return holder.mytasksPool;
}

// Prefixed tables, so the app can share a database with other projects.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS mytasks_spaces (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  view TEXT NOT NULL CHECK (view IN ('kanban','todo','calendar')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mytasks_tasks (
  id SERIAL PRIMARY KEY,
  space_id INTEGER NOT NULL REFERENCES mytasks_spaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','paused','done')),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  position DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE mytasks_spaces ADD COLUMN IF NOT EXISTS topics TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE mytasks_tasks ADD COLUMN IF NOT EXISTS topic TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS mytasks_tasks_space ON mytasks_tasks(space_id);
CREATE TABLE IF NOT EXISTS mytasks_settings (key TEXT PRIMARY KEY, value JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS mytasks_pending_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS mytasks_agent_usage (day DATE PRIMARY KEY, requests INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mytasks_login_failures (ip TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now());
`;

function ensureSchema() {
  holder.mytasksSchema ??= pool()
    // The advisory lock stops two cold starts from creating the tables at the same moment.
    .query(`BEGIN; SELECT pg_advisory_xact_lock(724001); ${SCHEMA} COMMIT;`)
    .then(() => undefined)
    .catch((e) => {
      holder.mytasksSchema = undefined;
      throw e;
    });
  return holder.mytasksSchema;
}

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

const wrap = (runner: Pool | PoolClient): Db => ({
  async query<T>(sql: string, params: unknown[] = []) {
    return (await runner.query(sql, params)).rows as T[];
  },
});

export const db: Db = {
  async query<T>(sql: string, params?: unknown[]) {
    await ensureSchema();
    return wrap(pool()).query<T>(sql, params);
  },
};

export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await pool().connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const out = await fn(wrap(client));
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => { broken = true; });
    throw e;
  } finally {
    client.release(broken);
  }
}

export async function closeDb() {
  await holder.mytasksPool?.end();
  holder.mytasksPool = undefined;
  holder.mytasksSchema = undefined;
}
