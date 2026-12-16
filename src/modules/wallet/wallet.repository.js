import { eq } from "drizzle-orm";

import { db } from "../../database/db.js";
import { wallets } from "../../database/schema/wallets.js";

export class WalletRepository {
  static async findByUserId(userId) {
    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);

    return wallet ?? null;
  }
  static async findById(walletId) {
    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.id, walletId));

    return wallet ?? null;
  }

  static async create(userId) {
    const [wallet] = await db
      .insert(wallets)
      .values({ userId })
      .onConflictDoNothing({ target: wallets.userId })
      .returning();

    // If another request created the wallet concurrently, fetch it.
    return wallet ?? this.findByUserId(userId);
  }
  static async findByUserIdTx(tx, userId) {
    const [wallet] = await tx
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId));

    return wallet ?? null;
  }

  static async updateBalance(tx, walletId, availableBalance, lockedBalance) {
    if (
      !walletId ||
      !Number.isSafeInteger(availableBalance) ||
      availableBalance < 0 ||
      !Number.isSafeInteger(lockedBalance) ||
      lockedBalance < 0
    ) {
      throw new Error("Invalid wallet balance update.");
    }

    const [wallet] = await tx
      .update(wallets)
      .set({
        availableBalance,
        lockedBalance,
        updatedAt: new Date(),
      })
      .where(eq(wallets.id, walletId))
      .returning();

    if (!wallet) {
      throw new Error("Wallet not found during balance update.");
    }

    return wallet;
  }

  static async findByUserIdForUpdate(tx, userId) {
    const [wallet] = await tx
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .for("update");

    return wallet ?? null;
  }
}
