import {
  pgTable,
  uuid,
  integer,
  text,
  timestamp,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";
import { users } from "./users.js";
import { escrows } from "./escrows.js";

export const userRatings = pgTable(
  "user_ratings",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    escrowId: uuid("escrow_id")
      .references(() => escrows.id, { onDelete: "cascade" })
      .notNull(),

    reviewerId: uuid("reviewer_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),

    reviewedUserId: uuid("reviewed_user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),

    rating: integer("rating").notNull(),

    review: text("review"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_ratings_escrow_reviewer_unique").on(
      table.escrowId,
      table.reviewerId,
    ),
    check(
      "user_ratings_rating_range",
      sql`${table.rating} >= 1 AND ${table.rating} <= 5`,
    ),
    check(
      "user_ratings_no_self_rating",
      sql`${table.reviewerId} <> ${table.reviewedUserId}`,
    ),
  ],
);
