import { depositKeyboard } from "./deposit.keyboard.js";

import { UserRepository } from "../user/user.repository.js";
import { AdminSettingsService } from "../settings/settings.service.js";

import {
  setDepositState,
  getDepositState,
  clearDepositState,
} from "./deposit.state.js";

import { logger } from "../../utils/logger.js";

const NETWORK_NAMES = {
  BTC: "Bitcoin (BTC)",
  TRC20: "USDT (TRC20)",
};

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

function formatUsd(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function registerDepositActions(bot) {
  // Open deposit menu.
  bot.action("DEPOSIT", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(
      "<b>MAKE A DEPOSIT</b>\n\n" +
        "Choose your preferred cryptocurrency deposit method.\n\n" +
        "• Bitcoin (BTC)\n" +
        "• Tether (USDT - TRC20)\n\n" +
        "<i>Select a network to continue.</i>",
      {
        parse_mode: "HTML",
        reply_markup: depositKeyboard().reply_markup,
      },
    );
  });

  // Select deposit network.
  bot.action(/^DEPOSIT_(BTC|TRC20)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const network = ctx.match[1];

    setDepositState(ctx.from.id, {
      network,
      step: "AMOUNT",
    });

    await ctx.reply(
      `<b>${NETWORK_NAMES[network]} Deposit</b>\n\n` +
        "Enter the amount you want to deposit in USD.\n\n" +
        "Example: <code>50</code> or <code>100.50</code>",
      {
        parse_mode: "HTML",
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  // User confirms that payment has been sent.
  bot.action("I_HAVE_DEPOSITED", async (ctx) => {
    await ctx.answerCbQuery();

    const telegramId = ctx.from.id;
    const state = getDepositState(telegramId);

    if (
      !state ||
      state.step !== "AWAITING_CONFIRMATION" ||
      !state.amountCents ||
      !state.address ||
      !NETWORK_NAMES[state.network]
    ) {
      return ctx.reply(
        "Your deposit session has expired. Please start a new deposit request.",
      );
    }

    const user = await UserRepository.findByTelegramId(telegramId);

    if (!user) {
      clearDepositState(telegramId);

      return ctx.reply(
        "We couldn't locate your Miles Capital account. Please contact support.",
      );
    }

    const amountCents = Number(state.amountCents);
    const minimumCents = await AdminSettingsService.getMinimumDeposit();

    if (!Number.isSafeInteger(amountCents) || amountCents < minimumCents) {
      return ctx.reply(
        `Invalid deposit amount. The current minimum deposit is ${formatUsd(minimumCents)}. Please start again.`,
      );
    }

    const admins = await UserRepository.findAdmins();

    if (!admins.length) {
      return ctx.reply(
        "We couldn't submit your payment report because no administrators are currently available. Please try again later.",
      );
    }

    const fullName =
      [user.firstName, user.lastName].filter(Boolean).join(" ") || "Unknown";

    const network = NETWORK_NAMES[state.network];

    const adminMessage = `
<b>MILES CAPITAL — DEPOSIT PAYMENT REPORTED</b>
━━━━━━━━━━━━━━━━━━
👤 <b>Customer:</b> ${escapeHtml(fullName)}
📛 <b>Username:</b> ${escapeHtml(user.username ? `@${user.username}` : "Not provided")}
🆔 <b>Telegram ID:</b> <code>${telegramId}</code>

💳 <b>Payment Method:</b> ${escapeHtml(network)}
💵 <b>Expected Deposit:</b> ${formatUsd(amountCents)}
🧾 <b>Deposit Fee:</b> $0.00
🏦 <b>Receiving Address:</b>
<pre>${escapeHtml(state.address)}</pre>

<badge> </badge>
🟡 <b>Status:</b> Awaiting admin verification.

The customer has reported sending payment.
`;

    let notified = 0;

    for (const admin of admins) {
      try {
        await ctx.telegram.sendMessage(
          admin.telegramId,
          adminMessage.replace("<badge> </badge>\n", ""),
          { parse_mode: "HTML" },
        );

        notified++;
      } catch (error) {
        logger.error(
          {
            error,
            adminId: admin.telegramId,
            telegramId,
          },
          "Deposit notification delivery failed",
        );
      }
    }

    if (notified === 0) {
      return ctx.reply(
        "Your payment report could not be delivered. Please try again later.",
      );
    }

    clearDepositState(telegramId);

    await ctx.editMessageText(
      "<b>PAYMENT REPORT SUBMITTED</b>\n\n" +
        "Your payment confirmation has been sent to our finance team.\n\n" +
        "Your deposit is currently awaiting verification. Your wallet will be credited once the payment has been confirmed.\n\n" +
        "<i>Thank you for using Miles Capital.</i>",
      { parse_mode: "HTML" },
    );
  });
}
