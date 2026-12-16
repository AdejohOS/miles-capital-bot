import {
  boolean,
  pgTable,
  text,
  timestamp,
  uuid,
  unique,
} from "drizzle-orm/pg-core";

import { users } from "./users.js";

export const userAddresses = pgTable(
  "user_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    userId: uuid("user_id")
      .references(() => users.id)
      .notNull(),

    network: text("network").notNull(),

    address: text("address").notNull(),

    isDefault: boolean("is_default").default(true).notNull(),

    createdAt: timestamp("created_at").defaultNow().notNull(),

    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    unique("user_addresses_user_network_unique").on(
      table.userId,
      table.network,
    ),
  ],
);
