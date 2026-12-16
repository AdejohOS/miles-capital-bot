import { db } from "../../database/db.js";
import { categories } from "../../database/schema/index.js";
import { eq } from "drizzle-orm";
import { CategoryRepository } from "./category.repository.js";

export class CategoryService {
  static async createCategory(data) {
    const [category] = await db.insert(categories).values(data).returning();

    return category;
  }

  static async getCategory(id) {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);

    return category ?? null;
  }

  static async updateCategory(id, data) {
    const [category] = await db
      .update(categories)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();

    return category ?? null;
  }

  static async deleteCategory(id) {
    return CategoryRepository.deleteCategoryIfEmpty(id);
  }
}
