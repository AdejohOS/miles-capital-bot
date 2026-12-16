import { eq, desc, count, and, inArray } from "drizzle-orm";

import { db } from "../../database/db.js";
import { walletTransactions } from "../../database/schema/index.js";

export class WalletTransactionRepository {
  static async findByUserIdPaginated(
    userId,
    page = 1,
    limit = 10,
    types = null,
  ) {
    const conditions = [eq(walletTransactions.userId, userId)];

    if (types?.length) {
      conditions.push(inArray(walletTransactions.type, types));
    }

    const whereCondition = and(...conditions);

    const transactions = await db
      .select({
        id: walletTransactions.id,
        type: walletTransactions.type,
        amount: walletTransactions.amount,
        balanceBefore: walletTransactions.balanceBefore,
        balanceAfter: walletTransactions.balanceAfter,
        reference: walletTransactions.reference,
        source: walletTransactions.source,
        escrowId: walletTransactions.escrowId,
        status: walletTransactions.status,
        notes: walletTransactions.notes,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .where(whereCondition)
      .orderBy(desc(walletTransactions.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    const [result] = await db
      .select({
        total: count(),
      })
      .from(walletTransactions)
      .where(whereCondition);

    return {
      transactions,
      total: Number(result?.total ?? 0),
      page,
      limit,
      totalPages: Math.ceil(Number(result?.total ?? 0) / limit),
    };
  }
}
