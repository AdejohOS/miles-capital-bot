import { db } from "../../database/db.js";
import { products, categories, orders } from "../../database/schema/index.js";
import { eq, desc, count, and } from "drizzle-orm";
import { PRODUCT_STATUS } from "../../utils/references.js";

export class ProductRepository {
  static async create(data) {
    const [product] = await db.insert(products).values(data).returning();

    return product;
  }

  static async findById(id) {
    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, id));

    return product ?? null;
  }

  static async update(id, data) {
    const [product] = await db
      .update(products)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    return product ?? null;
  }

  static async findActive(page = 1, limit = 5) {
    return db
      .select()
      .from(products)
      .where(eq(products.status, PRODUCT_STATUS.ACTIVE))
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
  }

  static async countActive() {
    const result = await db
      .select({
        total: count(),
      })
      .from(products)
      .where(eq(products.status, PRODUCT_STATUS.ACTIVE));

    return Number(result[0].total);
  }

  static async findAll(page = 1, limit = 5) {
    return db
      .select()
      .from(products)
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
  }

  static async countAll() {
    const result = await db
      .select({
        total: count(),
      })
      .from(products);

    return Number(result[0].total);
  }

  // Get product details together with its category.
  static async findDetails(id) {
    const [result] = await db
      .select({
        id: products.id,
        title: products.title,
        description: products.description,
        price: products.price,
        stock: products.stock,
        status: products.status,
        categoryId: categories.id,
        categoryName: categories.name,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.id, id))
      .limit(1);

    return result ?? null;
  }

  // Find active products belonging to a category.
  static async findActiveByCategory(categoryId, page = 1, limit = 5) {
    return db
      .select()
      .from(products)
      .where(
        and(
          eq(products.status, PRODUCT_STATUS.ACTIVE),
          eq(products.categoryId, categoryId),
        ),
      )
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
  }

  // Count active products belonging to a category.
  static async countActiveByCategory(categoryId) {
    const result = await db
      .select({ total: count() })
      .from(products)
      .where(
        and(
          eq(products.status, PRODUCT_STATUS.ACTIVE),
          eq(products.categoryId, categoryId),
        ),
      );

    return Number(result[0].total);
  }

  // Check whether a product has existing orders.
  static async hasOrders(productId) {
    const [result] = await db
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.productId, productId));

    return Number(result.total) > 0;
  }

  // Delete a product only when it has no existing orders.
  static async deleteIfNoOrders(productId) {
    return db.transaction(async (tx) => {
      const [product] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!product) {
        return { success: false, reason: "not_found" };
      }

      const [orderCount] = await tx
        .select({ total: count() })
        .from(orders)
        .where(eq(orders.productId, productId));

      if (Number(orderCount.total) > 0) {
        return { success: false, reason: "has_orders" };
      }

      await tx.delete(products).where(eq(products.id, productId));

      return { success: true };
    });
  }

  static async findByIdForUpdate(tx, id) {
    const [product] = await tx
      .select()
      .from(products)
      .where(eq(products.id, id))
      .for("update");

    return product ?? null;
  }

  static async updateTx(tx, id, data) {
    const [product] = await tx
      .update(products)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    return product ?? null;
  }
}
