import { Markup } from "telegraf";

import {
  withdrawalConfirmKeyboard,
  withdrawalMenuKeyboard,
  withdrawalHistoryKeyboard,
} from "./withdrawal.keyboard.js";
import { AdminSettingsService } from "../settings/settings.service.js";

import {
  getWithdrawalState,
  setWithdrawalState,
  clearWithdrawalState,
} from "./withdrawal.state.js";

import { UserRepository } from "../user/user.repository.js";
import { WalletAddressService } from "../wallet/wallet.address.service.js";

import {
  withdrawalConfirmationContent,
  withdrawalMenuContent,
  withdrawalHistoryContent,
} from "./withdrawal.content.js";

import { WalletRepository } from "../wallet/wallet.repository.js";
import { WithdrawalService } from "./withdrawal.service.js";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { styledButton } from "../../utils/telegram.js";

const SUPPORTED_NETWORKS = ["BTC", "TRC20"];

export function registerWithdrawalActions(bot) {
  // Withdrawal menu
  bot.action("WITHDRAWAL_MENU", async (ctx) => {
    await ctx.answerCbQuery();

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user) {
      return ctx.reply("User not found.");
    }

    const wallet = await WalletRepository.findByUserId(user.id);

    await ctx.editMessageText(withdrawalMenuContent(wallet), {
      parse_mode: "HTML",
      reply_markup: withdrawalMenuKeyboard().reply_markup,
    });
  });

  // Start withdrawal
  bot.action("WITHDRAW", async (ctx) => {
    await ctx.answerCbQuery();

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user) {
      return ctx.reply("User not found.");
    }

    setWithdrawalState(ctx.from.id, {
      step: "AMOUNT",
    });

    await ctx.reply("Enter the amount you want to withdraw in USD.", {
      reply_markup: {
        force_reply: true,
      },
    });
  });

  // Select withdrawal network
  bot.action(/^WITHDRAW_NETWORK:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const state = getWithdrawalState(ctx.from.id);
    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user || !state?.amount) {
      return ctx.reply(
        "Your withdrawal request is incomplete. Please start again.",
      );
    }

    const network = ctx.match[1];

    if (!SUPPORTED_NETWORKS.includes(network)) {
      return ctx.reply(
        "Unsupported withdrawal network. Select BTC or USDT TRC20.",
      );
    }

    const saved = await WalletAddressService.get(user.id, network);

    if (saved) {
      const updatedState = {
        ...state,
        network,
        address: saved.address,
        step: "CONFIRM",
      };

      setWithdrawalState(ctx.from.id, updatedState);

      return ctx.reply(withdrawalConfirmationContent(updatedState), {
        parse_mode: "HTML",
        reply_markup: withdrawalConfirmKeyboard().reply_markup,
      });
    }

    setWithdrawalState(ctx.from.id, {
      ...state,
      network,
      step: "ADDRESS",
    });

    const networkName = network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)";

    return ctx.reply(`Enter your ${networkName} receiving wallet address.`, {
      reply_markup: {
        force_reply: true,
      },
    });
  });

  // Change withdrawal address
  bot.action("CHANGE_WITHDRAW_ADDRESS", async (ctx) => {
    await ctx.answerCbQuery();

    const state = getWithdrawalState(ctx.from.id);

    if (!state?.network) {
      return ctx.reply(
        "Your withdrawal request is incomplete. Please start again.",
      );
    }

    setWithdrawalState(ctx.from.id, {
      ...state,
      step: "ADDRESS",
    });

    const networkName =
      state.network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)";

    await ctx.reply(`Enter your new ${networkName} receiving wallet address.`, {
      reply_markup: {
        force_reply: true,
      },
    });
  });

  // Confirm withdrawal
  bot.action("WITHDRAW_CONFIRM", async (ctx) => {
    await ctx.answerCbQuery();

    const state = getWithdrawalState(ctx.from.id);
    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (
      !user ||
      !state ||
      state.step !== "CONFIRM" ||
      !state.amount ||
      !state.network ||
      !state.address
    ) {
      return ctx.reply(
        "Your withdrawal request is incomplete. Please start again.",
      );
    }

    try {
      const minimumWithdrawal =
        await AdminSettingsService.getMinimumWithdrawal();

      if (
        !Number.isSafeInteger(state.amount) ||
        state.amount < minimumWithdrawal
      ) {
        return ctx.reply(
          `Your withdrawal amount is below the current minimum of $${formatMoney(fromMinorUnits(minimumWithdrawal))}.\n\nPlease start a new withdrawal request.`,
        );
      }
      const withdrawal = await WithdrawalService.create(ctx.from.id, state);

      const admins = await UserRepository.findAdmins();

      for (const admin of admins) {
        const adminMessage = `
<b>💸 MILES CAPITAL | NEW WITHDRAWAL REQUEST</b>
━━━━━━━━━━━━━━

<b>Reference</b>
<code>${withdrawal.reference}</code>

<b>User</b>
@${user.username || "N/A"}

<b>Name</b>
${user.firstName || "N/A"}

<b>Amount</b>
💰 $${formatMoney(fromMinorUnits(withdrawal.amount))}

<b>Network</b>
${withdrawal.network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)"}

<b>Wallet Address</b>
<code>${withdrawal.address}</code>

<b>Status</b>
🟡 Pending Approval

━━━━━━━━━━━━━━
<i>Secure Transactions. Smarter Finance.</i>
`;

        await ctx.telegram.sendMessage(admin.telegramId, adminMessage, {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [
              styledButton(
                "Review Withdrawal",
                `ADMIN_VIEW_WITHDRAWAL:${withdrawal.id}`,
                "primary",
              ),
            ],
          ]).reply_markup,
        });
      }

      clearWithdrawalState(ctx.from.id);

      await ctx.editMessageText(
        `
<b>✅ Withdrawal Request Submitted</b>
━━━━━━━━━━━━━━

Your withdrawal request has been submitted successfully.

<b>Reference</b>
<code>${withdrawal.reference}</code>

<b>Amount</b>
💰 $${formatMoney(fromMinorUnits(withdrawal.amount))}

<b>Status</b>
🟡 Pending Admin Approval

You will be notified when your withdrawal has been processed.

<i>Miles Capital — Secure Transactions. Smarter Finance.</i>
`,
        {
          parse_mode: "HTML",
        },
      );
    } catch (error) {
      console.error("Withdrawal submission failed:", error);

      await ctx.reply(
        error.message || "Unable to submit your withdrawal. Please try again.",
      );
    }
  });

  // Cancel withdrawal
  bot.action("CANCEL_WITHDRAWAL", async (ctx) => {
    await ctx.answerCbQuery();

    clearWithdrawalState(ctx.from.id);

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user) {
      return ctx.reply("User not found.");
    }

    const wallet = await WalletRepository.findByUserId(user.id);

    await ctx.editMessageText(withdrawalMenuContent(wallet), {
      parse_mode: "HTML",
      reply_markup: withdrawalMenuKeyboard().reply_markup,
    });
  });

  // Open withdrawal history
  bot.action("WITHDRAW_HISTORY", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const result = await WithdrawalService.listByUser(ctx.from.id, 1);

      const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

      await ctx.editMessageText(
        withdrawalHistoryContent(result.withdrawals, 1, totalPages),
        {
          parse_mode: "HTML",
          reply_markup: withdrawalHistoryKeyboard(1, totalPages).reply_markup,
        },
      );
    } catch (error) {
      console.error("Withdrawal history error:", error);

      await ctx.reply("Unable to load withdrawal history.");
    }
  });

  // Withdrawal history pagination
  bot.action(/^WITHDRAW_HISTORY_PAGE:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const page = Number(ctx.match[1]);

      const result = await WithdrawalService.listByUser(ctx.from.id, page);

      const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

      if (page < 1 || page > totalPages) {
        return ctx.reply("Invalid history page.");
      }

      await ctx.editMessageText(
        withdrawalHistoryContent(result.withdrawals, page, totalPages),
        {
          parse_mode: "HTML",
          reply_markup: withdrawalHistoryKeyboard(page, totalPages)
            .reply_markup,
        },
      );
    } catch (error) {
      console.error("Withdrawal history pagination error:", error);

      await ctx.reply("Unable to load withdrawal history.");
    }
  });
}
