import { AddressService } from "../address/address.service.js";
import { UserRepository } from "../user/user.repository.js";
import { depositAddressKeyboard } from "./deposit.keyboard.js";
import { AdminSettingsService } from "../settings/settings.service.js";

import {
  getDepositState,
  setDepositState,
  clearDepositState,
} from "./deposit.state.js";

import { logger } from "../../utils/logger.js";

const NETWORK_NAMES = {
  BTC: "Bitcoin (BTC)",
  TRC20: "USDT (TRC20)",
};

function escapeHtml(value) {
  return String(value).replace(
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

function parseAmountToCents(value) {
  const amount = value.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
    return null;
  }

  const [whole, decimal = ""] = amount.split(".");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));

  if (!Number.isSafeInteger(cents) || cents <= 0) {
    return null;
  }

  return cents;
}

function formatUsd(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function registerDepositHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (ctx.chat?.type !== "private") {
      return next();
    }

    const state = getDepositState(ctx.from.id);

    if (!state || state.step !== "AMOUNT") {
      return next();
    }

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user) {
      clearDepositState(ctx.from.id);
      return ctx.reply("Please start Miles Capital before making a deposit.");
    }

    const amountCents = parseAmountToCents(ctx.message.text);

    if (amountCents === null) {
      return ctx.reply(
        "Invalid amount.\n\nPlease enter a valid USD amount, for example: 50 or 100.50.",
      );
    }

    const minimumCents = await AdminSettingsService.getMinimumDeposit();

    if (amountCents < minimumCents) {
      return ctx.reply(
        `The minimum deposit is ${formatUsd(minimumCents)}.\n\nPlease enter another amount.`,
      );
    }

    const network = state.network;

    if (!NETWORK_NAMES[network]) {
      clearDepositState(ctx.from.id);
      return ctx.reply("Unsupported deposit method. Please start again.");
    }

    try {
      const assignedAddress = await AddressService.getOrAssignAddress(
        user.id,
        network,
      );

      if (!assignedAddress?.address) {
        return ctx.reply(
          "No deposit address is currently available for this network. Please contact support.",
        );
      }

      setDepositState(ctx.from.id, {
        network,
        amountCents,
        address: assignedAddress.address,
        step: "AWAITING_CONFIRMATION",
      });

      // Notify administrators about the new deposit request.
      const admins = await UserRepository.findAdmins();

      for (const admin of admins) {
        try {
          await ctx.telegram.sendMessage(
            admin.telegramId,
            `🆕 <b>NEW DEPOSIT REQUEST</b>

━━━━━━━━━━━━━━━━━━

👤 <b>User Details</b>
Name: ${escapeHtml(user.firstName || "N/A")}
Username: ${user.username ? `@${escapeHtml(user.username)}` : "No Username"}
Telegram ID: <code>${ctx.from.id}</code>

🌐 <b>Payment Network</b>
${NETWORK_NAMES[network]}

💰 <b>Deposit Amount</b>
${formatUsd(amountCents)}

🏦 <b>Assigned Deposit Address</b>
<code>${escapeHtml(assignedAddress.address)}</code>

🟡 <b>Status</b>
Waiting for blockchain payment.

⚠️ The user has not yet confirmed payment.`,
            {
              parse_mode: "HTML",
            },
          );
        } catch (notificationError) {
          logger.error(
            {
              error: notificationError,
              adminTelegramId: admin.telegramId,
              userTelegramId: ctx.from.id,
            },
            "Failed to notify admin about deposit request",
          );
        }
      }

      const message = `
<b>YOUR DEPOSIT DETAILS</b>
━━━━━━━━━━━━━━━━━━

<b>Payment Method:</b> ${NETWORK_NAMES[network]}
<b>Deposit Amount:</b> ${formatUsd(amountCents)}
<b>Transaction Fee:</b> $0.00
<b>Total to Send:</b> ${formatUsd(amountCents)}

<b>YOUR DEPOSIT ADDRESS</b>
<pre>${escapeHtml(assignedAddress.address)}</pre>

⚠️ <b>Important Instructions</b>
• Send your payment using the selected network only.
• Make sure you send the exact amount.
• Do not use a different blockchain network.
• Your deposit will be credited after payment verification.

After sending your payment, select the confirmation button below.
`;

      return ctx.reply(message, {
        parse_mode: "HTML",
        reply_markup: depositAddressKeyboard().reply_markup,
      });
    } catch (error) {
      if (error.message === "NO_AVAILABLE_ADDRESS") {
        return ctx.reply(
          "We're currently out of available deposit addresses for this network. Please contact support.",
        );
      }

      logger.error(
        { error, telegramId: ctx.from.id, network },
        "Miles Capital deposit address assignment failed",
      );

      return ctx.reply(
        "We couldn't generate your deposit instructions right now. Please try again later.",
      );
    }
  });
}
