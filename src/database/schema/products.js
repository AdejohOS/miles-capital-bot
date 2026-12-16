import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  numeric,
  integer,
} from "drizzle-orm/pg-core";

import { users } from "./users.js";
import { categories } from "./categories.js";

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),

  categoryId: uuid("category_id")
    .references(() => categories.id)
    .notNull(),

  title: varchar("title", { length: 255 }).notNull(),

  description: text("description").notNull(),

  price: numeric("price", { precision: 12, scale: 2 }).notNull(),

  stock: integer("stock").default(0).notNull(),

  imageFileId: text("image_file_id"),

  status: varchar("status", { length: 20 }).default("active").notNull(),

  createdBy: uuid("created_by")
    .references(() => users.id)
    .notNull(),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
