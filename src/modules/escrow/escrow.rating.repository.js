import { db } from "../../database/db.js";
import { userRatings } from "../../database/schema/index.js";
import { count, eq, sql } from "drizzle-orm";

export class EscrowRatingRepository {
  static async findByEscrowAndReviewer(escrowId, reviewerId) {
    const [rating] = await db
      .select()
      .from(userRatings)
      .where(
        sql`${userRatings.escrowId} = ${escrowId}
          AND ${userRatings.reviewerId} = ${reviewerId}`,
      )
      .limit(1);

    return rating ?? null;
  }

  static async create(tx, data) {
    const [rating] = await tx.insert(userRatings).values(data).returning();

    return rating;
  }

  static async getSummary(reviewedUserId) {
    const [summary] = await db
      .select({
        average: sql`COALESCE(AVG(${userRatings.rating}), 0)`,
        total: count(),
      })
      .from(userRatings)
      .where(eq(userRatings.reviewedUserId, reviewedUserId));

    return {
      average: Number(summary.average),
      total: Number(summary.total),
    };
  }

  static async getRecentReviews(reviewedUserId, limit = 10) {
    return db
      .select()
      .from(userRatings)
      .where(eq(userRatings.reviewedUserId, reviewedUserId))
      .orderBy(sql`${userRatings.createdAt} DESC`)
      .limit(limit);
  }
}
