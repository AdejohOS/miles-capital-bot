import { bigint, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users.js";
import { addressPool } from "./addressPool.js";

export const depositLogs = pgTable("deposit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),

  userId: uuid("user_id")
    .references(() => users.id, {
      onDelete: "restrict",
    })
    .notNull(),

  addressId: uuid("address_id")
    .references(() => addressPool.id)
    .notNull(),

  // USD cents: 2050 represents $20.50
  amount: bigint("amount", {
    mode: "number",
  }).notNull(),

  status: text("status").default("pending").notNull(),

  creditedBy: uuid("credited_by"),

  creditedAt: timestamp("credited_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
