import {
  pgSchema,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import type { Workspace } from "../app/model.ts";

const app = pgSchema("applyflow");
export const users = app.table("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  login: text("login").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  workspace: jsonb("workspace").$type<Workspace>(),
  version: integer("version").default(0).notNull(),
});
export const sessions = app.table("sessions", {
  digest: text("digest").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});
