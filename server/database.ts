import { readFileSync } from "node:fs";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

export function connect(url: string) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(url).hostname,
  );
  const pooler = new URL(url).hostname.endsWith(".pooler.supabase.com");
  // Official Supabase root is scoped to the shared pooler, never global Node TLS.
  const ca = pooler
    ? readFileSync(new URL("./supabase-root-2021.crt", import.meta.url), "utf8")
    : undefined;
  const sql = postgres(url, {
    max: 4,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ssl: local ? false : { rejectUnauthorized: true, ca },
    ...(local && process.env.PG_SOCKET ? { path: process.env.PG_SOCKET } : {}),
  });
  return { sql, db: drizzle(sql) };
}
