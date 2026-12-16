import { db } from "../../database/db.js";
import { categories, products } from "../../database/schema/index.js";
import { eq, asc, count } from "drizzle-orm";

export class CategoryRepository {
  static async findAll() {
    return db.select().from(categories).orderBy(asc(categories.name));
  }

  static async findCategoryById(id) {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    return category ?? null;
  }

  // Delete a category only when it contains no products.
  static async deleteCategoryIfEmpty(id) {
    return db.transaction(async (tx) => {
      const [category] = await tx
        .select()
        .from(categories)
        .where(eq(categories.id, id))
        .limit(1);

      if (!category) {
        return { success: false, reason: "not_found" };
      }

      const [result] = await tx
        .select({ total: count() })
        .from(products)
        .where(eq(products.categoryId, id));

      if (Number(result.total) > 0) {
        return { success: false, reason: "has_products" };
      }

      await tx.delete(categories).where(eq(categories.id, id));

      return { success: true };
    });
  }
}
