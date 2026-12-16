import { eq, desc, asc } from "drizzle-orm";
import { db } from "../../database/db.js";

import {
  wallets,
  walletTransactions,
  escrows,
  orders,
  withdrawals,
} from "../../database/schema/index.js";

export class LockedFundsRepository {
  static async getUserFinancialRecords(userId) {
    const [walletRows, escrowRows, orderRows, withdrawalRows, transactionRows] =
      await Promise.all([
        db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1),

        // Escrows where this user funded the deal
        db
          .select()
          .from(escrows)
          .where(eq(escrows.buyerId, userId))
          .orderBy(escrows.createdAt),

        // Orders funded by this user
        db
          .select()
          .from(orders)
          .where(eq(orders.buyerId, userId))
          .orderBy(orders.createdAt),

        // User's withdrawal requests
        db
          .select()
          .from(withdrawals)
          .where(eq(withdrawals.userId, userId))
          .orderBy(withdrawals.createdAt),

        // Complete wallet transaction history for matching
        db
          .select()
          .from(walletTransactions)
          .where(eq(walletTransactions.userId, userId))
          .orderBy(walletTransactions.createdAt),
      ]);

    return {
      wallet: walletRows[0] ?? null,
      escrows: escrowRows,
      orders: orderRows,
      withdrawals: withdrawalRows,
      transactions: transactionRows,
    };
  }
}
