import { bigint, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const platformBalance = pgTable("platform_balance", {
  currency: text("currency").primaryKey().default("USD"),

  balance: bigint("balance", {
    mode: "number",
  })
    .default(0)
    .notNull(),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
