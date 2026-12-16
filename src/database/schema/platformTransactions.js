import {
  bigint,
  pgTable,
  text,
  timestamp,
  uuid,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { escrows } from "./escrows.js";

export const platformTransactions = pgTable(
  "platform_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    escrowId: uuid("escrow_id")
      .references(() => escrows.id, {
        onDelete: "restrict",
      })
      .notNull(),

    type: text("type").notNull(),

    amount: bigint("amount", {
      mode: "number",
    }).notNull(),

    balanceBefore: bigint("balance_before", {
      mode: "number",
    }).notNull(),

    balanceAfter: bigint("balance_after", {
      mode: "number",
    }).notNull(),

    currency: text("currency").default("USD").notNull(),

    reference: text("reference").notNull(),

    notes: text("notes"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    referenceUnique: uniqueIndex("platform_transactions_reference_unique").on(
      table.reference,
    ),
  }),
);
