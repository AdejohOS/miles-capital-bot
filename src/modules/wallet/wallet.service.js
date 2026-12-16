import { WalletRepository } from "./wallet.repository.js";
import { eq } from "drizzle-orm";
import {
  platformBalance,
  platformTransactions,
} from "../../database/schema/index.js";
import { REFERENCES, generateReference } from "../../utils/references.js";
import { db } from "../../database/db.js";
import { WalletTransactionRepository } from "./wallet.transaction.repository.js";
import { DepositRepository } from "../deposit/deposit.repository.js";

import {
  WALLET_TRANSACTION_TYPES,
  WALLET_ORDER_TYPES,
} from "../../utils/references.js";

export class WalletService {
  static async getOrCreateWallet(userId) {
    return WalletRepository.create(userId);
  }

  static async getWallet(userId) {
    return WalletRepository.findByUserId(userId);
  }

  static formatUsd(cents) {
    const amount = Number(cents ?? 0);

    if (!Number.isSafeInteger(amount)) {
      throw new Error("Invalid or unsafe wallet amount");
    }

    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount / 100);
  }

  static getTotalBalance(wallet) {
    return (
      BigInt(wallet.availableBalance) + BigInt(wallet.lockedBalance)
    ).toString();
  }
  static async credit({ userId, adminId, amount, source }) {
    return db.transaction(async (tx) => {
      const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

      if (!wallet) {
        throw new Error("Wallet not found");
      }

      if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new Error("Invalid credit amount.");
      }

      if (!source || typeof source !== "string") {
        throw new Error("Please select a deposit source.");
      }

      const balanceBefore = wallet.availableBalance;
      const balanceAfter = balanceBefore + amount;

      await WalletRepository.updateBalance(
        tx,
        wallet.id,
        balanceAfter,
        wallet.lockedBalance,
      );

      const reference = generateReference(REFERENCES.ADMIN_CREDIT);

      await WalletTransactionRepository.create(tx, {
        walletId: wallet.id,
        userId,
        type: WALLET_TRANSACTION_TYPES.ADMIN_CREDIT,
        amount,
        balanceBefore,
        balanceAfter,
        reference,
        source,
        status: "completed",
        createdBy: adminId,
      });

      return WalletRepository.findByUserIdTx(tx, userId);
    });
  }

  static async debit({ userId, adminId, amount, notes }) {
    return db.transaction(async (tx) => {
      const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

      if (!wallet) {
        throw new Error("Wallet not found");
      }

      if (wallet.availableBalance < amount) {
        throw new Error("❌ Insufficient available balance");
      }

      if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new Error("Invalid debit amount.");
      }

      const balanceBefore = wallet.availableBalance;
      const balanceAfter = balanceBefore - amount;

      await WalletRepository.updateBalance(
        tx,
        wallet.id,
        balanceAfter,
        wallet.lockedBalance,
      );

      const reference = generateReference(REFERENCES.ADMIN_DEBIT);

      await WalletTransactionRepository.create(tx, {
        walletId: wallet.id,
        userId,
        type: "admin_debit",
        amount,
        balanceBefore,
        balanceAfter,
        reference,
        status: "completed",
        notes,
        createdBy: adminId,
      });

      return WalletRepository.findByUserIdTx(tx, userId);
    });
  }
  static async lockWithdrawalFunds(tx, { userId, amount, reference, notes }) {
    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    if (wallet.availableBalance < amount) {
      throw new Error("❌ Insufficient balance.");
    }

    const balanceBefore = wallet.availableBalance;
    const balanceAfter = balanceBefore - amount;
    const lockedAfter = wallet.lockedBalance + amount;

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      balanceAfter,
      lockedAfter,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_TRANSACTION_TYPES.WITHDRAWAL,
      amount,
      balanceBefore,
      balanceAfter,
      reference: `${reference}-LOCK`,
      status: "pending",
      notes,
    });

    return true;
  }
  static async completeWithdrawal(tx, { userId, amount, reference, notes }) {
    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    if (wallet.lockedBalance < amount) {
      throw new Error("Locked balance is insufficient.");
    }

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      wallet.availableBalance,
      wallet.lockedBalance - amount,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_TRANSACTION_TYPES.WITHDRAWAL,
      amount,
      balanceBefore: wallet.availableBalance,
      balanceAfter: wallet.availableBalance,
      reference: `${reference}-COMPLETE`,
      status: "completed",
      notes,
    });

    return true;
  }
  static async rejectWithdrawal(tx, { userId, amount, reference, notes }) {
    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    if (wallet.lockedBalance < amount) {
      throw new Error("Locked balance is insufficient.");
    }

    const availableAfter = wallet.availableBalance + amount;

    const lockedAfter = wallet.lockedBalance - amount;

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      availableAfter,
      lockedAfter,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_TRANSACTION_TYPES.WITHDRAWAL,
      amount,
      balanceBefore: wallet.availableBalance,
      balanceAfter: availableAfter,
      reference: `${reference}-REJECT`,
      status: "completed",
      notes,
    });

    return true;
  }

  static async lockFunds(tx, { userId, amount, reference, notes, escrowId }) {
    // Validate escrow funding details
    if (
      !userId ||
      !reference ||
      !escrowId ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      throw new Error("Invalid escrow funding details.");
    }

    // Lock buyer wallet
    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    // Validate existing wallet balances
    const availableBalance = Number(wallet.availableBalance);
    const lockedBalance = Number(wallet.lockedBalance);

    if (
      !Number.isSafeInteger(availableBalance) ||
      availableBalance < 0 ||
      !Number.isSafeInteger(lockedBalance) ||
      lockedBalance < 0
    ) {
      throw new Error("Invalid wallet balance.");
    }

    // Check sufficient available balance
    if (availableBalance < amount) {
      throw new Error("❌ Insufficient balance.");
    }

    // Calculate resulting balances
    const balanceAfter = availableBalance - amount;
    const lockedAfter = lockedBalance + amount;

    if (
      !Number.isSafeInteger(balanceAfter) ||
      !Number.isSafeInteger(lockedAfter) ||
      balanceAfter < 0
    ) {
      throw new Error("Escrow funding exceeds the supported balance limit.");
    }

    // Move funds from available to locked balance
    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      balanceAfter,
      lockedAfter,
    );

    // Record escrow lock transaction
    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      escrowId,
      type: WALLET_TRANSACTION_TYPES.ESCROW_LOCK,
      amount,
      balanceBefore: availableBalance,
      balanceAfter,
      reference,
      status: "completed",
      notes,
    });

    return WalletRepository.findByUserIdTx(tx, userId);
  }

  static async releaseLockedFunds(
    tx,
    {
      buyerId,
      sellerId,
      escrowId,
      amount,
      buyerFee = 0,
      sellerFee = 0,
      reference,
      notes,
    },
  ) {
    // Validate all amounts (stored in cents)
    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !Number.isSafeInteger(buyerFee) ||
      buyerFee < 0 ||
      !Number.isSafeInteger(sellerFee) ||
      sellerFee < 0
    ) {
      throw new Error("Invalid escrow release amounts.");
    }

    if (sellerFee > amount) {
      throw new Error("Seller fee cannot exceed the escrow amount.");
    }

    if (
      !buyerId ||
      !sellerId ||
      buyerId === sellerId ||
      !escrowId ||
      !reference
    ) {
      throw new Error("Invalid escrow release details.");
    }

    const totalLocked = amount + buyerFee;
    const sellerPayout = amount - sellerFee;
    const totalFee = buyerFee + sellerFee;

    if (
      !Number.isSafeInteger(totalLocked) ||
      !Number.isSafeInteger(sellerPayout) ||
      !Number.isSafeInteger(totalFee)
    ) {
      throw new Error("Escrow release amount exceeds the supported limit.");
    }

    // Lock user wallets in a consistent order
    const userIds = [buyerId, sellerId].sort();
    const walletsByUserId = {};

    for (const userId of userIds) {
      walletsByUserId[userId] = await WalletRepository.findByUserIdForUpdate(
        tx,
        userId,
      );
    }

    const buyerWallet = walletsByUserId[buyerId];
    const sellerWallet = walletsByUserId[sellerId];

    if (!buyerWallet) {
      throw new Error("Buyer wallet not found.");
    }

    if (!sellerWallet) {
      throw new Error("Seller wallet not found.");
    }

    // Validate existing wallet balances
    const buyerAvailableBalance = Number(buyerWallet.availableBalance);
    const buyerLockedBalance = Number(buyerWallet.lockedBalance);
    const sellerAvailableBalance = Number(sellerWallet.availableBalance);
    const sellerLockedBalance = Number(sellerWallet.lockedBalance);

    if (
      !Number.isSafeInteger(buyerAvailableBalance) ||
      buyerAvailableBalance < 0 ||
      !Number.isSafeInteger(buyerLockedBalance) ||
      buyerLockedBalance < 0 ||
      !Number.isSafeInteger(sellerAvailableBalance) ||
      sellerAvailableBalance < 0 ||
      !Number.isSafeInteger(sellerLockedBalance) ||
      sellerLockedBalance < 0
    ) {
      throw new Error("Invalid wallet balance.");
    }

    if (buyerLockedBalance < totalLocked) {
      throw new Error("Locked balance is insufficient.");
    }

    // Calculate resulting balances
    const buyerLockedBalanceAfter = buyerLockedBalance - totalLocked;

    const sellerBalanceAfter = sellerAvailableBalance + sellerPayout;

    if (
      !Number.isSafeInteger(buyerLockedBalanceAfter) ||
      buyerLockedBalanceAfter < 0
    ) {
      throw new Error("Invalid buyer locked balance.");
    }

    if (!Number.isSafeInteger(sellerBalanceAfter)) {
      throw new Error("Seller wallet balance exceeds the supported limit.");
    }

    // Remove the full locked amount from the buyer
    await WalletRepository.updateBalance(
      tx,
      buyerWallet.id,
      buyerAvailableBalance,
      buyerLockedBalanceAfter,
    );

    // Credit the seller after deducting their fee
    await WalletRepository.updateBalance(
      tx,
      sellerWallet.id,
      sellerBalanceAfter,
      sellerLockedBalance,
    );

    // Record buyer transaction
    await WalletTransactionRepository.create(tx, {
      walletId: buyerWallet.id,
      userId: buyerId,
      type: WALLET_TRANSACTION_TYPES.ESCROW_RELEASE,
      amount: totalLocked,
      balanceBefore: buyerAvailableBalance,
      balanceAfter: buyerAvailableBalance,
      reference: `${reference}-REL-BUYER`,
      status: "completed",
      notes,
    });

    // Record seller transaction
    await WalletTransactionRepository.create(tx, {
      walletId: sellerWallet.id,
      userId: sellerId,
      type: WALLET_TRANSACTION_TYPES.ESCROW_PAYMENT,
      amount: sellerPayout,
      balanceBefore: sellerAvailableBalance,
      balanceAfter: sellerBalanceAfter,
      reference: `${reference}-REL-SELLER`,
      status: "completed",
      notes,
    });

    // Credit the platform treasury only when fees exist
    if (totalFee > 0) {
      // Ensure the USD treasury account exists
      await tx
        .insert(platformBalance)
        .values({
          currency: "USD",
          balance: 0,
          updatedAt: new Date(),
        })
        .onConflictDoNothing();

      // Lock the treasury balance before updating it
      const [treasury] = await tx
        .select()
        .from(platformBalance)
        .where(eq(platformBalance.currency, "USD"))
        .for("update");

      if (!treasury) {
        throw new Error("Platform treasury account not found.");
      }

      const balanceBefore = Number(treasury.balance);
      const balanceAfter = balanceBefore + totalFee;

      if (
        !Number.isSafeInteger(balanceBefore) ||
        balanceBefore < 0 ||
        !Number.isSafeInteger(balanceAfter)
      ) {
        throw new Error("Invalid platform treasury balance.");
      }

      // Update platform treasury
      await tx
        .update(platformBalance)
        .set({
          balance: balanceAfter,
          updatedAt: new Date(),
        })
        .where(eq(platformBalance.currency, "USD"));

      // Record collected escrow fees
      await tx.insert(platformTransactions).values({
        escrowId,
        type: "ESCROW_FEE",
        amount: totalFee,
        balanceBefore,
        balanceAfter,
        currency: "USD",
        reference: `${reference}-FEE`,
        notes: `Buyer fee: ${buyerFee} cents; Seller fee: ${sellerFee} cents.`,
      });
    }

    return true;
  }

  static async refundLockedFunds(tx, { buyerId, amount, reference, notes }) {
    // Validate refund details
    if (
      !buyerId ||
      !reference ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      throw new Error("Invalid escrow refund details.");
    }

    // Lock buyer wallet
    const buyerWallet = await WalletRepository.findByUserIdForUpdate(
      tx,
      buyerId,
    );

    if (!buyerWallet) {
      throw new Error("Buyer wallet not found.");
    }

    // Validate existing balances
    const availableBalance = Number(buyerWallet.availableBalance);
    const lockedBalance = Number(buyerWallet.lockedBalance);

    if (
      !Number.isSafeInteger(availableBalance) ||
      availableBalance < 0 ||
      !Number.isSafeInteger(lockedBalance) ||
      lockedBalance < 0
    ) {
      throw new Error("Invalid buyer wallet balance.");
    }

    if (lockedBalance < amount) {
      throw new Error("Locked balance is insufficient.");
    }

    // Calculate resulting balances
    const availableAfter = availableBalance + amount;
    const lockedAfter = lockedBalance - amount;

    if (
      !Number.isSafeInteger(availableAfter) ||
      !Number.isSafeInteger(lockedAfter) ||
      lockedAfter < 0
    ) {
      throw new Error("Refund amount exceeds the supported balance limit.");
    }

    // Restore buyer's available balance and reduce locked balance
    await WalletRepository.updateBalance(
      tx,
      buyerWallet.id,
      availableAfter,
      lockedAfter,
    );

    // Record refund transaction
    await WalletTransactionRepository.create(tx, {
      walletId: buyerWallet.id,
      userId: buyerId,
      type: WALLET_TRANSACTION_TYPES.ESCROW_REFUND,
      amount,
      balanceBefore: availableBalance,
      balanceAfter: availableAfter,
      reference: `${reference}-REFUND`,
      status: "completed",
      notes,
    });

    return true;
  }

  static async lockOrderFunds(tx, { userId, amount, reference, notes }) {
    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    if (wallet.availableBalance < amount) {
      throw new Error("❌ Insufficient balance.");
    }

    const balanceBefore = Number(wallet.availableBalance);
    const lockedBalance = Number(wallet.lockedBalance);
    const transactionAmount = Number(amount);

    const balanceAfter = balanceBefore - transactionAmount;
    const lockedAfter = lockedBalance + transactionAmount;

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      balanceAfter,
      lockedAfter,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_ORDER_TYPES.ORDER_LOCK,
      amount,
      balanceBefore,
      balanceAfter,
      reference,
      status: "completed",
      notes,
    });

    return WalletRepository.findByUserIdTx(tx, userId);
  }

  static async releaseOrderFunds(tx, { userId, amount, reference, notes }) {
    const normalizedAmount = Number(amount);

    if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount <= 0) {
      throw new Error("Invalid order amount for wallet release.");
    }

    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    const availableBalance = Number(wallet.availableBalance);
    const lockedBalance = Number(wallet.lockedBalance);

    if (lockedBalance < normalizedAmount) {
      throw new Error("Locked balance is insufficient.");
    }

    const lockedAfter = lockedBalance - normalizedAmount;

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      availableBalance,
      lockedAfter,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_ORDER_TYPES.ORDER_RELEASE,
      amount: normalizedAmount,
      balanceBefore: availableBalance,
      balanceAfter: availableBalance,
      reference,
      status: "completed",
      notes,
    });

    return true;
  }

  static async refundOrderFunds(tx, { userId, amount, reference, notes }) {
    const normalizedAmount = Number(amount);

    if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount <= 0) {
      throw new Error("Invalid order amount for refund.");
    }

    const wallet = await WalletRepository.findByUserIdForUpdate(tx, userId);

    if (!wallet) {
      throw new Error("Wallet not found.");
    }

    const availableBalance = Number(wallet.availableBalance);
    const lockedBalance = Number(wallet.lockedBalance);

    if (lockedBalance < normalizedAmount) {
      throw new Error("Locked balance is insufficient.");
    }

    const availableAfter = availableBalance + normalizedAmount;
    const lockedAfter = lockedBalance - normalizedAmount;

    await WalletRepository.updateBalance(
      tx,
      wallet.id,
      availableAfter,
      lockedAfter,
    );

    await WalletTransactionRepository.create(tx, {
      walletId: wallet.id,
      userId,
      type: WALLET_ORDER_TYPES.ORDER_REFUND,
      amount: normalizedAmount,
      balanceBefore: availableBalance,
      balanceAfter: availableAfter,
      reference,
      status: "completed",
      notes,
    });

    return true;
  }
}
