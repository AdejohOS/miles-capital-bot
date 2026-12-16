import { db } from "../../database/db.js";
import { generateReference, REFERENCES } from "../../utils/references.js";
import { UserRepository } from "../user/user.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { AdminSettingsService } from "../settings/settings.service.js";

import { WithdrawalRepository } from "./withdrawal.repository.js";
import { WITHDRAWAL_STATUS } from "../../utils/references.js";

export class WithdrawalService {
  static async create(telegramId, state) {
    if (!state?.amount || !state?.network || !state?.address) {
      throw new Error("Incomplete withdrawal request.");
    }

    if (!Number.isSafeInteger(state.amount) || state.amount <= 0) {
      throw new Error("Invalid withdrawal amount.");
    }

    const minimumWithdrawal = await AdminSettingsService.getMinimumWithdrawal();

    if (state.amount < minimumWithdrawal) {
      throw new Error(
        `Minimum withdrawal amount is $${(minimumWithdrawal / 100).toFixed(2)}.`,
      );
    }

    const user = await UserRepository.findByTelegramId(telegramId);

    if (!user) {
      throw new Error("User not found.");
    }

    if (!["BTC", "TRC20"].includes(state.network)) {
      throw new Error("Unsupported withdrawal network.");
    }

    return db.transaction(async (tx) => {
      const reference = generateReference(REFERENCES.WITHDRAWAL);

      await WalletService.lockWithdrawalFunds(tx, {
        userId: user.id,
        amount: state.amount,
        reference,
        notes: `${state.network} withdrawal`,
      });

      const withdrawal = await WithdrawalRepository.create(tx, {
        userId: user.id,
        amount: state.amount,
        network: state.network,
        address: state.address,
        reference,
        status: WITHDRAWAL_STATUS.PENDING,
      });

      return withdrawal;
    });
  }
  static async listByStatus(status, page = 1, limit = 5) {
    const withdrawals = await WithdrawalRepository.findByStatusPag(
      status,
      page,
      limit,
    );

    const total = await WithdrawalRepository.countByStatus(status);

    return {
      withdrawals,
      total,
      page,
      limit,
    };
  }
  static async getWithdrawal(id) {
    return WithdrawalRepository.findDetails(id);
  }
  static async markAsPaid(withdrawalId, adminTelegramId) {
    const admin = await UserRepository.findByTelegramId(adminTelegramId);

    if (!admin) {
      throw new Error("Admin not found.");
    }

    return db.transaction(async (tx) => {
      const withdrawal = await WithdrawalRepository.findByIdForUpdate(
        tx,
        withdrawalId,
      );

      if (!withdrawal) {
        throw new Error("Withdrawal not found.");
      }

      if (withdrawal.status !== WITHDRAWAL_STATUS.PENDING) {
        throw new Error("Withdrawal has already been processed.");
      }

      // Settle the user's locked withdrawal funds
      await WalletService.completeWithdrawal(tx, {
        userId: withdrawal.userId,
        amount: withdrawal.amount,
        reference: withdrawal.reference,
        notes: "Manual withdrawal payout completed by admin",
      });

      // Update withdrawal status
      const updated = await WithdrawalRepository.update(tx, withdrawal.id, {
        status: WITHDRAWAL_STATUS.COMPLETED,
        approvedBy: admin.id,
        approvedAt: new Date(),
        completedAt: new Date(),
      });

      return updated;
    });
  }
  static async reject(withdrawalId, adminTelegramId) {
    const admin = await UserRepository.findByTelegramId(adminTelegramId);

    if (!admin) {
      throw new Error("Admin not found.");
    }

    return db.transaction(async (tx) => {
      const withdrawal = await WithdrawalRepository.findByIdForUpdate(
        tx,
        withdrawalId,
      );

      if (!withdrawal) {
        throw new Error("Withdrawal not found.");
      }

      if (withdrawal.status !== WITHDRAWAL_STATUS.PENDING) {
        throw new Error("Withdrawal has already been processed.");
      }

      await WalletService.rejectWithdrawal(tx, {
        userId: withdrawal.userId,
        amount: withdrawal.amount,
        reference: withdrawal.reference,
        notes: "Withdrawal Rejected",
      });

      const updated = await WithdrawalRepository.update(tx, withdrawal.id, {
        status: WITHDRAWAL_STATUS.REJECTED,
        rejectedBy: admin.id,
        rejectedAt: new Date(),
      });

      return updated;
    });
  }
  static async listByUser(telegramId, page = 1, limit = 5) {
    const user = await UserRepository.findByTelegramId(telegramId);

    if (!user) {
      throw new Error("User not found.");
    }

    const withdrawals = await WithdrawalRepository.findByUserIdPag(
      user.id,
      page,
      limit,
    );

    const total = await WithdrawalRepository.countByUserId(user.id);

    return {
      withdrawals,
      total,
      page,
      limit,
    };
  }
}
