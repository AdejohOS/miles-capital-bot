import { eq } from "drizzle-orm";

import { db } from "../../database/db.js";
import { users } from "../../database/schema/users.js";

export class UserRepository {
  static async findByTelegramId(telegramId) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.telegramId, telegramId))
      .limit(1);

    return user ?? null;
  }

  static async findById(id) {
    const [user] = await db.select().from(users).where(eq(users.id, id));

    return user ?? null;
  }

  static async create(data) {
    const [user] = await db.insert(users).values(data).returning();

    return user;
  }

  static async updateProfile(id, data) {
    const [user] = await db
      .update(users)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    return user ?? null;
  }

  static async findAdmins() {
    return db.select().from(users).where(eq(users.role, "admin"));
  }

  static async findByUsername(username) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));

    return user ?? null;
  }

  static async updateStatus(userId, status) {
    const [user] = await db
      .update(users)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    return user ?? null;
  }

  static async findAllTelegramIds() {
    return db
      .select({
        telegramId: users.telegramId,
      })
      .from(users);
  }
}
