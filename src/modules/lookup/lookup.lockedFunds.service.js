import { LockedFundsRepository } from "./lookup.lockedFunds.repository.js";

import {
  ESCROW_STATUS,
  ORDER_STATUS,
  WITHDRAWAL_STATUS,
  WALLET_TRANSACTION_TYPES,
  WALLET_ORDER_TYPES,
} from "../../utils/references.js";

export class LockedFundsService {
  static toAmount(value) {
    const amount = Number(value);

    return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
  }

  static async investigate(userId) {
    const records = await LockedFundsRepository.getUserFinancialRecords(userId);

    const { wallet, escrows, orders, withdrawals, transactions } = records;

    const issues = [];

    const summary = {
      actualLockedBalance: wallet ? this.toAmount(wallet.lockedBalance) : null,

      expectedLockedAmount: 0,
      unresolvedAmount: 0,
      difference: null,

      activeEscrows: 0,
      activeOrders: 0,
      pendingWithdrawals: 0,

      issueCount: 0,
    };

    if (!wallet) {
      issues.push({
        severity: "critical",
        type: "missing_wallet",
        message: "User does not have a wallet record.",
      });
    }

    if (wallet && summary.actualLockedBalance === null) {
      issues.push({
        severity: "critical",
        type: "invalid_wallet_balance",
        message: "Wallet locked balance is not a valid integer amount.",
      });
    }

    const findTransactions = (type, reference) =>
      transactions.filter(
        (transaction) =>
          transaction.type === type && transaction.reference === reference,
      );

    const validateLock = ({
      recordType,
      recordNumber,
      recordId,
      amount,
      lockType,
      lockReference,
      lockStatus = "completed",
      settlementType,
      settlementReference,
      status,
    }) => {
      const lockTransactions = findTransactions(lockType, lockReference);

      const settlementTransactions = settlementType
        ? findTransactions(settlementType, settlementReference)
        : [];

      const validateTransaction = (transaction, expectedStatus, kind) => {
        if (transaction.userId !== userId) {
          issues.push({
            severity: "critical",
            type: "transaction_user_mismatch",
            reference: recordNumber,
            transactionId: transaction.id,
            message: `${kind} transaction belongs to another user.`,
          });
        }

        if (wallet && transaction.walletId !== wallet.id) {
          issues.push({
            severity: "critical",
            type: "transaction_wallet_mismatch",
            reference: recordNumber,
            transactionId: transaction.id,
            message: `${kind} transaction belongs to another wallet.`,
          });
        }

        if (transaction.status !== expectedStatus) {
          issues.push({
            severity: "high",
            type: "transaction_status_mismatch",
            reference: recordNumber,
            transactionId: transaction.id,
            expectedStatus,
            actualStatus: transaction.status,
            message: `${kind} transaction has an unexpected status.`,
          });
          console.log("STATUS MISMATCH DEBUG:", {
            recordType,
            recordNumber,
            transactionId: transaction.id,
            transactionType: transaction.type,
            reference: transaction.reference,
            expectedStatus,
            actualStatus: transaction.status,
            lockStatus,
            kind,
          });
        }

        const transactionAmount = this.toAmount(transaction.amount);

        if (transactionAmount === null || transactionAmount !== amount) {
          issues.push({
            severity: "high",
            type: `${kind}_amount_mismatch`,
            reference: recordNumber,
            expectedAmount: amount,
            transactionAmount,
            transactionId: transaction.id,
            message: `${kind} transaction amount does not match ${recordNumber}.`,
          });
        }

        if (
          recordType === "escrow" &&
          kind === "lock" &&
          transaction.escrowId &&
          transaction.escrowId !== recordId
        ) {
          issues.push({
            severity: "high",
            type: "escrow_transaction_id_mismatch",
            reference: recordNumber,
            transactionId: transaction.id,
            message: "Escrow lock transaction references a different escrow.",
          });
        }
      };

      if (lockTransactions.length === 0) {
        issues.push({
          severity: "high",
          type: "missing_lock_transaction",
          recordType,
          reference: recordNumber,
          amount,
          status,
          message: `Missing lock transaction for ${recordNumber}.`,
        });
      }

      if (lockTransactions.length > 1) {
        issues.push({
          severity: "critical",
          type: "duplicate_lock_transaction",
          recordType,
          reference: recordNumber,
          amount,
          count: lockTransactions.length,
          message: `Multiple lock transactions found for ${recordNumber}.`,
        });
      }

      for (const transaction of lockTransactions) {
        validateTransaction(transaction, lockStatus, "lock");
      }

      if (settlementType) {
        if (settlementTransactions.length === 0) {
          issues.push({
            severity: "high",
            type: "missing_settlement_transaction",
            recordType,
            reference: recordNumber,
            amount,
            status,
            message: `Missing settlement transaction for ${recordNumber}.`,
          });
        }

        if (settlementTransactions.length > 1) {
          issues.push({
            severity: "critical",
            type: "duplicate_settlement_transaction",
            recordType,
            reference: recordNumber,
            count: settlementTransactions.length,
            message: `Multiple settlement transactions found for ${recordNumber}.`,
          });
        }

        for (const transaction of settlementTransactions) {
          validateTransaction(transaction, "completed", "settlement");
        }
      }
    };

    // --------------------------------
    // ESCROW RECONCILIATION
    // --------------------------------

    for (const escrow of escrows) {
      const amount = this.toAmount(escrow.amount);

      if (amount === null || amount <= 0) {
        issues.push({
          severity: "critical",
          type: "invalid_escrow_amount",
          reference: escrow.escrowNumber,
          message: "Escrow has an invalid amount.",
        });

        continue;
      }

      let settlementType = null;
      let settlementReference = null;
      let isActive = false;

      switch (escrow.status) {
        case ESCROW_STATUS.PENDING:
        case ESCROW_STATUS.ACCEPTED:
        case ESCROW_STATUS.DELIVERED:
        case ESCROW_STATUS.DISPUTED:
          isActive = true;
          break;

        case ESCROW_STATUS.COMPLETED:
          settlementType = WALLET_TRANSACTION_TYPES.ESCROW_RELEASE;
          settlementReference = `${escrow.escrowNumber}-REL-BUYER`;
          break;

        case ESCROW_STATUS.REJECTED:
        case ESCROW_STATUS.REFUNDED:
        case ESCROW_STATUS.CANCELLED:
          settlementType = WALLET_TRANSACTION_TYPES.ESCROW_REFUND;
          settlementReference = `${escrow.escrowNumber}-REFUND`;
          break;

        default:
          summary.unresolvedAmount += amount;

          issues.push({
            severity: "medium",
            type: "unknown_escrow_status",
            reference: escrow.escrowNumber,
            status: escrow.status,
            amount,
            message: "Escrow status requires manual review.",
          });

          continue;
      }

      if (isActive) {
        summary.activeEscrows += 1;
        summary.expectedLockedAmount += amount;
      }

      validateLock({
        recordType: "escrow",
        recordNumber: escrow.escrowNumber,
        recordId: escrow.id,
        amount,
        lockType: WALLET_TRANSACTION_TYPES.ESCROW_LOCK,
        lockReference: escrow.escrowNumber,
        lockStatus: "completed",
        settlementType,
        settlementReference,
        status: escrow.status,
      });
    }

    // --------------------------------
    // ORDER RECONCILIATION
    // --------------------------------

    for (const order of orders) {
      const amount = this.toAmount(order.amount);

      if (amount === null || amount <= 0) {
        issues.push({
          severity: "critical",
          type: "invalid_order_amount",
          reference: order.orderNumber,
          message: "Order has an invalid amount.",
        });

        continue;
      }

      let settlementType = null;
      let isActive = false;

      switch (order.status) {
        case ORDER_STATUS.PENDING:
        case ORDER_STATUS.SHIPPED:
        case ORDER_STATUS.DELIVERED:
          isActive = true;
          break;

        case ORDER_STATUS.COMPLETED:
          settlementType = WALLET_ORDER_TYPES.ORDER_RELEASE;
          break;

        case ORDER_STATUS.REFUNDED:
          settlementType = WALLET_ORDER_TYPES.ORDER_REFUND;
          break;

        case ORDER_STATUS.CANCELLED:
        case ORDER_STATUS.DISPUTED:
          summary.unresolvedAmount += amount;

          issues.push({
            severity: "medium",
            type: "order_requires_review",
            reference: order.orderNumber,
            status: order.status,
            amount,
            message: "Order status requires manual financial review.",
          });

          validateLock({
            recordType: "order",
            recordNumber: order.orderNumber,
            amount,
            lockType: WALLET_ORDER_TYPES.ORDER_LOCK,
            lockReference: order.orderNumber,
            lockStatus: "completed",
            settlementType,
            settlementReference: order.orderNumber,
            status: order.status,
          });

          continue;

        default:
          summary.unresolvedAmount += amount;

          issues.push({
            severity: "medium",
            type: "unknown_order_status",
            reference: order.orderNumber,
            status: order.status,
            amount,
            message: "Unknown order status requires manual review.",
          });

          continue;
      }

      if (isActive) {
        summary.activeOrders += 1;
        summary.expectedLockedAmount += amount;
      }

      validateLock({
        recordType: "order",
        recordNumber: order.orderNumber,
        amount,
        lockType: WALLET_ORDER_TYPES.ORDER_LOCK,
        lockReference: order.orderNumber,
        settlementType,
        settlementReference: order.orderNumber,
        status: order.status,
      });
    }

    // --------------------------------
    // WITHDRAWAL RECONCILIATION
    // --------------------------------

    for (const withdrawal of withdrawals) {
      const amount = this.toAmount(withdrawal.amount);

      if (amount === null || amount <= 0) {
        issues.push({
          severity: "critical",
          type: "invalid_withdrawal_amount",
          reference: withdrawal.reference,
          message: "Withdrawal has an invalid amount.",
        });

        continue;
      }

      let settlementReference = null;
      let isPending = false;

      switch (withdrawal.status) {
        case WITHDRAWAL_STATUS.PENDING:
          isPending = true;
          break;

        case WITHDRAWAL_STATUS.COMPLETED:
          settlementReference = `${withdrawal.reference}-COMPLETE`;
          break;

        case WITHDRAWAL_STATUS.REJECTED:
          settlementReference = `${withdrawal.reference}-REJECT`;
          break;

        case WITHDRAWAL_STATUS.APPROVED:
        case WITHDRAWAL_STATUS.WITHDRAWAL:
          summary.unresolvedAmount += amount;

          issues.push({
            severity: "medium",
            type: "withdrawal_requires_review",
            reference: withdrawal.reference,
            status: withdrawal.status,
            amount,
            message: "Withdrawal status requires manual review.",
          });

          validateLock({
            recordType: "withdrawal",
            recordNumber: withdrawal.reference,
            amount,
            lockType: WALLET_TRANSACTION_TYPES.WITHDRAWAL,
            lockReference: `${withdrawal.reference}-LOCK`,
            lockStatus: "pending",
            settlementType: isPending
              ? null
              : WALLET_TRANSACTION_TYPES.WITHDRAWAL,
            settlementReference,
            status: withdrawal.status,
          });

          continue;

        default:
          summary.unresolvedAmount += amount;

          issues.push({
            severity: "medium",
            type: "unknown_withdrawal_status",
            reference: withdrawal.reference,
            status: withdrawal.status,
            amount,
            message: "Unknown withdrawal status requires manual review.",
          });

          continue;
      }

      if (isPending) {
        summary.pendingWithdrawals += 1;
        summary.expectedLockedAmount += amount;
      }

      validateLock({
        recordType: "withdrawal",
        recordNumber: withdrawal.reference,
        lockStatus: "pending",
        amount,
        lockType: WALLET_TRANSACTION_TYPES.WITHDRAWAL,
        lockReference: `${withdrawal.reference}-LOCK`,
        settlementType: isPending ? null : WALLET_TRANSACTION_TYPES.WITHDRAWAL,
        settlementReference,
        status: withdrawal.status,
      });
    }

    // --------------------------------
    // ORPHANED LOCK TRANSACTIONS
    // --------------------------------

    const escrowNumbers = new Set(escrows.map((item) => item.escrowNumber));

    const orderNumbers = new Set(orders.map((item) => item.orderNumber));

    const withdrawalReferences = new Set(
      withdrawals.map((item) => item.reference),
    );

    for (const transaction of transactions) {
      let orphaned = false;

      if (transaction.type === WALLET_TRANSACTION_TYPES.ESCROW_LOCK) {
        orphaned = !escrowNumbers.has(transaction.reference);
      }

      if (transaction.type === WALLET_ORDER_TYPES.ORDER_LOCK) {
        orphaned = !orderNumbers.has(transaction.reference);
      }

      if (
        transaction.type === WALLET_TRANSACTION_TYPES.WITHDRAWAL &&
        transaction.reference?.endsWith("-LOCK")
      ) {
        const baseReference = transaction.reference.slice(0, -5);

        orphaned = !withdrawalReferences.has(baseReference);
      }

      if (orphaned) {
        issues.push({
          severity: "critical",
          type: "orphaned_lock_transaction",
          transactionId: transaction.id,
          reference: transaction.reference,
          amount: transaction.amount,
          message: "Lock transaction has no matching business record.",
        });
      }
    }

    // --------------------------------
    // FINAL BALANCE COMPARISON
    // --------------------------------

    if (summary.actualLockedBalance !== null) {
      summary.difference =
        summary.actualLockedBalance - summary.expectedLockedAmount;
    }

    summary.issueCount = issues.length;

    return {
      wallet: {
        availableBalance: wallet
          ? this.toAmount(wallet.availableBalance)
          : null,
        actualLockedBalance: summary.actualLockedBalance,
      },

      summary,

      records: {
        escrows,
        orders,
        withdrawals,
      },

      issues,
      transactions,
    };
  }
}
