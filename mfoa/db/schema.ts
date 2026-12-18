import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  created: integer("created").notNull(),
  total: integer("total").notNull(),
  booking: text("booking").notNull(),
}, t => [index("orders_owner").on(t.owner,t.created)]);

export const schedules = sqliteTable("schedules", {
  city: text("city").primaryKey(),
  revision: integer("revision").notNull(),
  programme: text("programme").notNull(),
});
export const managers = sqliteTable("cinema_manager", {
  id: integer("id").primaryKey(),
  userId: text("user_id").notNull(),
});
