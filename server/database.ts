import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

export function connect(url: string) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(url).hostname,
  );
  const sql = postgres(url, {
    max: 4,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ssl: local ? false : { rejectUnauthorized: true },
    ...(local && process.env.PG_SOCKET ? { path: process.env.PG_SOCKET } : {}),
  });
  return { sql, db: drizzle(sql) };
}
