import { walletTransactions } from "../../database/schema/index.js";
import { eq } from "drizzle-orm";

export class WalletTransactionRepository {
  static async create(tx, data) {
    if (
      !data ||
      !data.walletId ||
      !data.userId ||
      !data.reference ||
      !Number.isSafeInteger(data.amount) ||
      data.amount <= 0
    ) {
      throw new Error("Invalid wallet transaction details.");
    }

    const [transaction] = await tx
      .insert(walletTransactions)
      .values(data)
      .returning();

    if (!transaction) {
      throw new Error("Failed to create wallet transaction.");
    }

    return transaction;
  }

  static async findByReference(reference) {
    const [transaction] = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.reference, reference))
      .limit(1);

    return transaction ?? null;
  }
}
