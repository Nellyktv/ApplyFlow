import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable("accounts", {
  owner: text("owner").primaryKey(),
  workspace: text("workspace").notNull(),
  version: integer("version").notNull().default(1),
});
