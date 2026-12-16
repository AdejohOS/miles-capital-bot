import { sendEscrowConfirmation } from "./escrow.helpers.js";
import { getEscrowState, setEscrowState } from "./escrow.state.js";
import { UserRepository } from "../user/user.repository.js";
import { getDisputeState, clearDisputeState } from "./escrow.dispute.state.js";
import { EscrowService } from "./escrow.service.js";
import {
  viewEscrowKeyboard,
  escrowUserResultKeyboard,
  escrowUserNotFoundKeyboard,
} from "./escrow.keyboard.js";
import {
  formatMoney,
  fromMinorUnits,
  toMinorUnits,
} from "../../utils/money.js";
import { Markup } from "telegraf";

export function registerEscrowHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (ctx.chat.type !== "private") {
      return next();
    }

    const state = getEscrowState(ctx.from.id);

    if (state) {
      // Search for a registered Miles Capital user.
      if (state.step === "SEARCH_USER") {
        const username = ctx.message.text.trim().replace(/^@/, "");

        if (!/^[a-zA-Z0-9_]{5,32}$/.test(username)) {
          return ctx.reply(
            "Please enter a valid Telegram username, including @. Example: @seller123",
          );
        }

        const seller = await UserRepository.findByUsername(username);

        if (!seller) {
          return ctx.reply(
            `❌ <b>User not found!</b>\n\nUser @${username} is not registered with Miles Capital.`,
            {
              parse_mode: "HTML",
              reply_markup: escrowUserNotFoundKeyboard().reply_markup,
            },
          );
        }

        if (seller.status === "banned" || seller.status === "suspended") {
          return ctx.reply(
            "🚫 <b>Escrow Unavailable</b>\n\nThis user cannot currently participate in Miles Capital escrow deals.",
            {
              parse_mode: "HTML",
              reply_markup: Markup.inlineKeyboard([
                [Markup.button.callback("🤝 Deal Menu", "ESCROW_PANEL")],
              ]).reply_markup,
            },
          );
        }

        if (String(seller.telegramId) === String(ctx.from.id)) {
          return ctx.reply(
            "<b>You cannot create a deal with yourself.</b> Please enter another username.",
            { parse_mode: "HTML" },
          );
        }

        setEscrowState(ctx.from.id, {
          ...state,
          step: "SEARCH_RESULT",
          seller,
        });

        const displayName =
          [seller.firstName, seller.lastName].filter(Boolean).join(" ") ||
          "Miles Capital User";

        return ctx.reply(
          `👤 <b>User Found</b>\n\n<b>Name:</b> ${displayName}\n<b>Username:</b> @${seller.username}\n\nWould you like to create an escrow deal with this user?`,
          {
            parse_mode: "HTML",
            reply_markup: escrowUserResultKeyboard().reply_markup,
          },
        );
      }

      // Direct seller entry when creating an escrow.
      if (state.step === "SELLER") {
        const sellerUsername = ctx.message.text.trim();

        if (!/^@[a-zA-Z0-9_]{5,32}$/.test(sellerUsername)) {
          return ctx.reply(
            "❌ Please enter a valid Telegram username, including @. Example: @seller123",
          );
        }

        const username = sellerUsername.slice(1);
        const seller = await UserRepository.findByUsername(username);

        if (!seller) {
          return ctx.reply(
            `❌ <b>User not found!</b>\n\nUser ${sellerUsername} is not registered with Miles Capital.`,
            {
              parse_mode: "HTML",
              reply_markup: escrowUserNotFoundKeyboard().reply_markup,
            },
          );
        }

        if (seller.status === "banned" || seller.status === "suspended") {
          return ctx.reply(
            "🚫 <b>Escrow Unavailable</b>\n\nThis user cannot currently participate in escrow deals.",
            {
              parse_mode: "HTML",
              reply_markup: Markup.inlineKeyboard([
                [Markup.button.callback("🤝 Deal Menu", "ESCROW_PANEL")],
              ]).reply_markup,
            },
          );
        }

        if (String(seller.telegramId) === String(ctx.from.id)) {
          return ctx.reply(
            "❌ You cannot create a deal with yourself. Please enter another username.",
          );
        }

        setEscrowState(ctx.from.id, {
          ...state,
          step: "AMOUNT",
          seller,
        });

        return ctx.reply("Enter the deal amount in USD.", {
          reply_markup: {
            force_reply: true,
          },
        });
      }

      // Enter deal amount.
      if (state.step === "AMOUNT") {
        const rawAmount = ctx.message.text.trim();

        if (!/^\d+(\.\d{1,2})?$/.test(rawAmount)) {
          return ctx.reply(
            "❌ Please enter a valid amount, such as 20 or 20.50.",
          );
        }

        let amount;

        try {
          amount = toMinorUnits(rawAmount);
        } catch {
          return ctx.reply("❌ Please enter a valid positive amount.");
        }

        if (amount < 2000) {
          return ctx.reply("❌ Minimum escrow deal amount is $20.00.");
        }

        setEscrowState(ctx.from.id, {
          ...state,
          step: "TITLE",
          amount,
        });

        return ctx.reply("Enter the deal title.", {
          reply_markup: {
            force_reply: true,
          },
        });
      }

      // Enter deal title.
      if (state.step === "TITLE") {
        const title = ctx.message.text.trim();

        if (!title || title.length > 100) {
          return ctx.reply(
            "❌ Deal title must contain between 1 and 100 characters.",
          );
        }

        setEscrowState(ctx.from.id, {
          ...state,
          step: "DESCRIPTION",
          title,
        });

        return ctx.reply("Enter a description of the deal.", {
          reply_markup: {
            force_reply: true,
          },
        });
      }

      // Enter deal description.
      if (state.step === "DESCRIPTION") {
        const description = ctx.message.text.trim();

        if (!description || description.length > 2000) {
          return ctx.reply(
            "❌ Deal description must contain between 1 and 2,000 characters.",
          );
        }

        setEscrowState(ctx.from.id, {
          ...state,
          step: "CONFIRM",
          description,
        });

        return sendEscrowConfirmation(ctx);
      }
    }

    // Handle dispute submissions.
    const dispute = getDisputeState(ctx.from.id);

    if (dispute && dispute.step === "REASON") {
      try {
        const escrow = await EscrowService.openDispute(
          dispute.escrowId,
          ctx.from.id,
          ctx.message.text.trim(),
        );

        const details = await EscrowService.getEscrow(escrow.id);

        if (details.sellerTelegramId !== ctx.from.id) {
          await ctx.telegram.sendMessage(
            details.sellerTelegramId,
            `⚖️ <b>Dispute Opened</b>

A dispute has been opened for this deal.

Funds remain locked while the case is reviewed.`,
            {
              parse_mode: "HTML",
              reply_markup: viewEscrowKeyboard(details.id).reply_markup,
            },
          );
        }

        if (details.buyerTelegramId !== ctx.from.id) {
          await ctx.telegram.sendMessage(
            details.buyerTelegramId,
            `⚖️ <b>Dispute Opened</b>

The deal is now under dispute.

An administrator will review the case.`,
            {
              parse_mode: "HTML",
              reply_markup: viewEscrowKeyboard(details.id).reply_markup,
            },
          );
        }

        const admins = await UserRepository.findAdmins();

        for (const admin of admins) {
          await ctx.telegram.sendMessage(
            admin.telegramId,
            `🚨 <b>New Miles Capital Deal Dispute</b>

<code>${details.escrowNumber}</code>

<b>Buyer:</b> @${details.buyerUsername}
<b>Seller:</b> @${details.sellerUsername}

💰 $${formatMoney(fromMinorUnits(details.amount))}

<b>Reason:</b>
<blockquote>${details.disputeReason}</blockquote>`,
            {
              parse_mode: "HTML",
              reply_markup: Markup.inlineKeyboard([
                [
                  Markup.button.callback(
                    "⚖️ Review Dispute",
                    `VIEW_ESCROW:${details.id}`,
                  ),
                ],
              ]).reply_markup,
            },
          );
        }

        clearDisputeState(ctx.from.id);

        return ctx.reply(
          `✅ Your dispute has been submitted.

Our administrators have been notified.

Funds remain securely locked until a decision is made.`,
        );
      } catch (error) {
        console.error("Miles Capital dispute submission error:", error);

        return ctx.reply("❌ Unable to submit your dispute. Please try again.");
      }
    }

    return next();
  });
}
