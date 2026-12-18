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

// The server only keeps a digest of the login proof and a wrapped wallet key.
export const customerWallets = sqliteTable("customer_wallets", {
  account: text("account").primaryKey(),
  verifier: text("verifier").notNull(),
  sealed: text("sealed").notNull(),
  created: integer("created").notNull(),
});
export const walletAttempts = sqliteTable("wallet_attempts", {
  bucket: text("bucket").primaryKey(),
  since: integer("since").notNull(),
  attempts: integer("attempts").notNull(),
}, t => [index("wallet_attempts_since").on(t.since)]);

// The address and code are never stored in clear text.
export const mailChallenges = sqliteTable("mail_challenges",{
  account:text("account").primaryKey(),
  nonce:text("nonce").notNull(),
  digest:text("digest").notNull(),
  expires:integer("expires").notNull(),
  tries:integer("tries").notNull(),
},t=>[index("mail_expiry").on(t.expires)]);
export const mailSettings = sqliteTable("mail_settings",{
  id:integer("id").primaryKey(),
  encrypted:text("encrypted").notNull(),
});
