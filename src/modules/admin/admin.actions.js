import { Markup } from "telegraf";
import { isAdmin } from "../../config/admin.js";
import {
  adminKeyboard,
  searchUserKeyboard,
  adminStatisticsKeyboard,
} from "./admin.keyboard.js";
import {
  adminWithdrawalMenuKeyboard,
  withdrawalListKeyboard,
  adminWithdrawalDetailsKeyboard,
} from "./admin.withdrawal.keyboard.js";

import {
  setAdminState,
  getAdminState,
  clearAdminState,
} from "./admin.state.js";
import { sendConfirmation } from "./admin.helpers.js";
import { CREDIT_SOURCES } from "../../utils/references.js";

import { AdminService } from "./admin.service.js";
import { WithdrawalService } from "../withdrawal/withdrawal.service.js";
import {
  withdrawalListContent,
  adminWithdrawalDetailsContent,
} from "./admin.withdrawal.content.js";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { statisticsContent } from "./admin.content.js";
import {
  adminDisputeContent,
  pendingDisputesContent,
} from "./admin.dispute.content.js";
import {
  adminDisputeKeyboard,
  pendingDisputesKeyboard,
} from "./admin.dispute.keyboard.js";

export function registerAdminActions(bot) {
  // Admin dashboard
  bot.action("ADMIN_PANEL", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    return ctx.editMessageText(
      "<b>MILES CAPITAL</b>\n\n⚙️ <b>Administration Dashboard</b>\n\nSelect an option to manage the platform.",
      {
        parse_mode: "HTML",
        reply_markup: adminKeyboard().reply_markup,
      },
    );
  });

  bot.action("ADMIN_STATS", async (ctx) => {
    await ctx.answerCbQuery();

    const stats = await AdminService.getStatistics();

    await ctx.editMessageText(statisticsContent(stats), {
      parse_mode: "HTML",
      reply_markup: adminStatisticsKeyboard().reply_markup,
    });
  });

  bot.action("ADMIN_CREDIT", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    setAdminState(ctx.from.id, {
      action: "credit",
    });

    return ctx.editMessageText(
      "<b>MILES CAPITAL</b>\n\n💳 <b>Credit User Wallet</b>\n\nHow would you like to find the recipient?",
      {
        parse_mode: "HTML",
        reply_markup: searchUserKeyboard().reply_markup,
      },
    );
  });
  bot.action("ADMIN_DEBIT", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    setAdminState(ctx.from.id, {
      action: "debit",
    });

    return ctx.editMessageText(
      "<b>MILES CAPITAL</b>\n\n💳 <b>Debit User Wallet</b>\n\nHow would you like to find the recipient?",
      {
        parse_mode: "HTML",
        reply_markup: searchUserKeyboard().reply_markup,
      },
    );
  });

  // Search by username
  bot.action("SEARCH_USERNAME", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const state = getAdminState(ctx.from.id);

    setAdminState(ctx.from.id, {
      ...state,
      step: "SEARCH_USERNAME",
      startedAt: Date.now(),
    });

    return ctx.reply(
      "👤 <b>Find User</b>\n\nEnter the recipient's Telegram username, including @.\n\nExample: @username001",
      {
        parse_mode: "HTML",
        reply_markup: { force_reply: true },
      },
    );
  });

  // Search by deposit address
  bot.action("SEARCH_ADDRESS", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const state = getAdminState(ctx.from.id);

    setAdminState(ctx.from.id, {
      ...state,
      step: "SEARCH_ADDRESS",
    });

    return ctx.reply(
      "🏦 <b>Find User by Deposit Address</b>\n\nPaste the user's assigned BTC or USDT TRC20 deposit address.",
      {
        parse_mode: "HTML",
        reply_markup: { force_reply: true },
      },
    );
  });

  // Select deposit source
  bot.action(/^NETWORK_SOURCE:([A-Z0-9_]+)$/, async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const state = getAdminState(ctx.from.id);

    if (!state || state.action !== "credit" || state.step !== "ENTER_NETWORK") {
      return ctx.reply(
        "This wallet credit session has expired. Please start again.",
      );
    }

    const selectedNetwork = CREDIT_SOURCES.find(
      (source) => source.value === ctx.match[1],
    );

    if (!selectedNetwork) {
      return ctx.reply("Unsupported deposit source.");
    }

    setAdminState(ctx.from.id, {
      ...state,
      network: selectedNetwork.value,
      step: "CONFIRM",
    });

    return sendConfirmation(ctx);
  });

  // Confirm wallet credit
  bot.action("CONFIRM_WALLET_ACTION", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const state = getAdminState(ctx.from.id);

    if (
      !state ||
      state.step !== "CONFIRM" ||
      !["credit", "debit"].includes(state.action) ||
      !state.user ||
      !Number.isSafeInteger(state.amount) ||
      state.amount <= 0
    ) {
      return ctx.reply(
        "This wallet action is invalid or has expired. Please start again.",
      );
    }

    try {
      let wallet;

      if (state.action === "credit") {
        wallet = await AdminService.creditWallet(state, ctx.from.id);
      } else if (state.action === "debit") {
        wallet = await AdminService.debitWallet(state, ctx.from.id);
      } else {
        throw new Error("Invalid wallet action.");
      }

      clearAdminState(ctx.from.id);

      const actionTitle =
        state.action === "debit"
          ? "Wallet Debit Successful"
          : "Wallet Credit Successful";

      await ctx.editMessageText(
        `<b>MILES CAPITAL</b>
━━━━━━━━━━━━━━━━

✅ <b>${actionTitle}</b>

👤 <b>Account Holder:</b>
${state.user.username ? `@${state.user.username}` : state.user.firstName}

💰 <b>Transaction Amount:</b>
$${formatMoney(fromMinorUnits(state.amount))}

💳 <b>New Available Balance:</b>
$${formatMoney(fromMinorUnits(wallet.availableBalance))}

📩 <b>Account Notification:</b> Being processed.`,
        {
          parse_mode: "HTML",
        },
      );

      try {
        const isDebit = state.action === "debit";

        const emoji = isDebit ? "💸" : "🎉";

        const userTitle = isDebit
          ? "Wallet Debit Notification"
          : "Wallet Credit Notification";

        await ctx.telegram.sendMessage(
          state.user.telegramId,
          `<b>MILES CAPITAL</b>

${emoji} <b>${userTitle}</b>

Your Miles Capital wallet has been ${isDebit ? "debited" : "credited"} successfully.

💰 <b>Transaction Amount:</b>
$${formatMoney(fromMinorUnits(state.amount))}
${!isDebit ? `\n🌐 <b>Deposit Source:</b> ${state.network}` : ""}

💳 <b>Available Balance:</b>
$${formatMoney(fromMinorUnits(wallet.availableBalance))}

Thank you for choosing Miles Capital.

<i>Secure Transactions. Smarter Finance.</i>`,
          {
            parse_mode: "HTML",
          },
        );

        await ctx.editMessageText(
          `<b>MILES CAPITAL</b>
━━━━━━━━━━━━━━━━
✅ <b>${actionTitle}</b>

👤 <b>Account Holder:</b>
${state.user.username ? `@${state.user.username}` : state.user.firstName}

💰 <b>Amount:</b> $${formatMoney(fromMinorUnits(state.amount))}

💳 <b>New Balance:</b> $${formatMoney(fromMinorUnits(wallet.availableBalance))}

📩 <b>Account Notification:</b> Successfully sent.`,
          {
            parse_mode: "HTML",
          },
        );
      } catch (err) {
        console.error("Failed to notify user:", err);

        await ctx.reply(
          "⚠️ The wallet transaction was successful, but the user notification could not be delivered.",
        );
      }
    } catch (error) {
      console.error("Miles Capital wallet transaction error:", error);

      await ctx.reply(`❌ Wallet transaction failed.\n\n${error.message}`);
    }
  });

  // Cancel wallet credit
  bot.action("CANCEL_WALLET_ACTION", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized access.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    clearAdminState(ctx.from.id);

    return ctx.editMessageText(
      "<b>MILES CAPITAL</b>\n\n❌ Wallet credit cancelled.",
      {
        parse_mode: "HTML",
        reply_markup: adminKeyboard().reply_markup,
      },
    );
  });

  bot.action("ADMIN_WITHDRAWALS", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(
      `💸 <b>Miles Capital Withdrawal Center</b>

Choose a category.`,
      {
        parse_mode: "HTML",
        reply_markup: adminWithdrawalMenuKeyboard().reply_markup,
      },
    );
  });

  bot.action(/^ADMIN_WITHDRAWAL_LIST:(.+):(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const status = ctx.match[1];
    const page = Number(ctx.match[2]);

    const result = await WithdrawalService.listByStatus(status, page);

    const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

    await ctx.editMessageText(
      withdrawalListContent(
        status.toUpperCase(),
        result.withdrawals,
        page,
        totalPages,
      ),
      {
        parse_mode: "HTML",
        reply_markup: withdrawalListKeyboard(
          status,
          page,
          totalPages,
          result.withdrawals,
        ).reply_markup,
      },
    );
  });

  bot.action(/^ADMIN_VIEW_WITHDRAWAL:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const withdrawal = await WithdrawalService.getWithdrawal(ctx.match[1]);

    if (!withdrawal) {
      return ctx.reply("Withdrawal not found.");
    }

    await ctx.editMessageText(adminWithdrawalDetailsContent(withdrawal), {
      parse_mode: "HTML",
      reply_markup: adminWithdrawalDetailsKeyboard(withdrawal).reply_markup,
    });
  });

  // Step 1: Ask admin to confirm payment
  bot.action(/^ADMIN_MARK_PAID:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const withdrawalId = ctx.match[1];

    try {
      const withdrawal = await WithdrawalService.getWithdrawal(withdrawalId);

      if (!withdrawal) {
        return ctx.reply("Withdrawal not found.");
      }

      if (withdrawal.status !== "pending") {
        return ctx.reply("This withdrawal has already been processed.");
      }

      const network =
        withdrawal.network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)";

      await ctx.editMessageText(
        `⚠️ <b>Confirm Manual Payout</b>

Are you sure you have successfully sent the cryptocurrency to the user's wallet address?

<b>Reference:</b>
<code>${withdrawal.reference}</code>

<b>Amount:</b>
$${formatMoney(fromMinorUnits(withdrawal.amount))}

<b>Network:</b>
${network}

<b>Wallet Address:</b>
<code>${withdrawal.address}</code>

Only confirm if the payment has actually been sent.`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [
              Markup.button.callback(
                "✅ Yes, Payment Sent",
                `ADMIN_CONFIRM_PAID:${withdrawalId}`,
              ),
            ],
            [
              Markup.button.callback(
                "↩️ Cancel",
                `ADMIN_VIEW_WITHDRAWAL:${withdrawalId}`,
              ),
            ],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  // Step 2: Complete withdrawal after admin confirmation
  bot.action(/^ADMIN_CONFIRM_PAID:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const withdrawal = await WithdrawalService.markAsPaid(
        ctx.match[1],
        ctx.from.id,
      );

      const details = await WithdrawalService.getWithdrawal(withdrawal.id);

      await ctx.editMessageText(
        `✅ <b>Withdrawal Marked as Paid</b>

<b>Reference:</b>
<code>${details.reference}</code>

The withdrawal has been completed successfully.`,
        {
          parse_mode: "HTML",
        },
      );

      await ctx.telegram.sendMessage(
        details.telegramId,
        `<b>✅ Withdrawal Approved</b>
━━━━━━━━━━━━━━

Your withdrawal request has been successfully processed.

<b>Reference:</b>
<code>${details.reference}</code>

<b>Amount:</b>
💰 $${formatMoney(fromMinorUnits(details.amount))}

<b>Network:</b>
${details.network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)"}

<b>Status:</b>
COMPLETED

<i>Miles Capital — Secure Transactions. Smarter Finance.</i>`,
        {
          parse_mode: "HTML",
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  // Reject withdrawal
  bot.action(/^ADMIN_REJECT_WITHDRAWAL:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const withdrawal = await WithdrawalService.reject(
        ctx.match[1],
        ctx.from.id,
      );

      const details = await WithdrawalService.getWithdrawal(withdrawal.id);

      await ctx.editMessageText(
        `❌ <b>Withdrawal Rejected</b>

The withdrawal request has been rejected.
The locked funds have been returned to the user's wallet.`,
        {
          parse_mode: "HTML",
        },
      );

      await ctx.telegram.sendMessage(
        details.telegramId,
        `<b>❌ Withdrawal Rejected</b>
━━━━━━━━━━━━━━

Your withdrawal request has been rejected.

<b>Reference:</b>
<code>${details.reference}</code>

The funds have been returned to your available wallet balance.

<i>Miles Capital — Secure Transactions. Smarter Finance.</i>`,
        {
          parse_mode: "HTML",
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action("ADMIN_DISPUTES", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(adminDisputeContent(), {
      parse_mode: "HTML",
      reply_markup: adminDisputeKeyboard().reply_markup,
    });
  });

  bot.action(/^ADMIN_PENDING_DISPUTES:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const page = Number(ctx.match[1]);

    const data = await EscrowService.getPendingDisputes(page);

    await ctx.editMessageText(pendingDisputesContent(data), {
      parse_mode: "HTML",
      reply_markup: pendingDisputesKeyboard(
        data.escrows,
        data.page,
        Math.ceil(data.total / data.limit),
      ).reply_markup,
    });
  });
}
