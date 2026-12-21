import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  created: integer("created").notNull(),
  total: integer("total").notNull(),
  booking: text("booking").notNull(),
  reward: integer("reward"),
}, t => [index("orders_owner").on(t.owner,t.created),uniqueIndex("orders_reward").on(t.owner,t.mode,t.reward)]);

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

export const profiles=sqliteTable("customer_profiles",{
  owner:text("owner").primaryKey(),
  encrypted:text("encrypted").notNull(),
  subscribed:integer("subscribed",{mode:"boolean"}).notNull(),
  joined:integer("joined").notNull(),
  subscribedAt:integer("subscribed_at").notNull(),
  unsubscribe:text("unsubscribe").notNull().unique(),
});
export const deliveries=sqliteTable("customer_deliveries",{
  id:text("id").primaryKey(),
  sent:integer("sent").notNull(),
  state:text("state").notNull(),
},t=>[index("deliveries_sent").on(t.sent)]);
