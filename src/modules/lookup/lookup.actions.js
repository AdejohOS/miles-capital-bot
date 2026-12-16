import { Markup } from "telegraf";
import { isAdmin } from "../../config/admin.js";

import { userLookupContent } from "./lookup.content.js";
import { userLookupKeyboard } from "./lookup.keyboard.js";
import { lockedFundsContent } from "./lookup.content.js";
import { LockedFundsService } from "./lookup.lockedFunds.service.js";
import { AdminLookupRepository } from "./lookup.repository.js";

import {
  setAdminState,
  getAdminState,
  clearAdminState,
} from "../../modules/admin/admin.state.js";

export function registerAdminLookupActions(bot) {
  bot.action("USER_LOOKUP", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(userLookupContent(), {
      parse_mode: "HTML",
      reply_markup: userLookupKeyboard().reply_markup,
    });
  });

  bot.action("LOOKUP_USERNAME", async (ctx) => {
    await ctx.answerCbQuery();

    setAdminState(ctx.from.id, { step: "LOOKUP_USERNAME" });

    await ctx.reply("Enter the username.\n\nExample:\n@username001", {
      reply_markup: {
        force_reply: true,
        selective: true,
        input_field_placeholder: "Enter username...",
      },
    });
  });

  bot.action("LOOKUP_ADDRESS", async (ctx) => {
    await ctx.answerCbQuery();

    setAdminState(ctx.from.id, { step: "LOOKUP_ADDRESS" });

    await ctx.reply("Paste the wallet address.", {
      reply_markup: {
        force_reply: true,
        selective: true,
        input_field_placeholder: "Paste wallet address...",
      },
    });
  });

  // Investigate a selected user's locked funds
  bot.action(/^INVESTIGATE_LOCKED:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery("Investigating locked funds...");

    const userId = ctx.match[1];

    try {
      const result = await LockedFundsService.investigate(userId);

      await ctx.editMessageText(lockedFundsContent(result), {
        parse_mode: "HTML",
        reply_markup: Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "⬅ Back to User Profile",
              `BACK_TO_USER:${userId}`,
            ),
          ],
        ]).reply_markup,
      });
    } catch (error) {
      console.error("Locked funds investigation failed:", error);

      await ctx.reply(
        "❌ Unable to investigate this user's locked funds. Please try again.",
      );
    }
  });

  // Start individual message flow
  bot.action(/^SEND_USER_MESSAGE:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const userId = ctx.match[1];

    try {
      const user = await AdminLookupRepository.getUserProfile(userId);

      if (!user) {
        return ctx.reply("❌ User not found.");
      }

      if (!user.telegramId) {
        return ctx.reply("❌ This user has no Telegram ID.");
      }

      setAdminState(ctx.from.id, {
        action: "direct_message",
        step: "WAITING_FOR_DIRECT_MESSAGE",
        recipient: {
          id: user.id,
          telegramId: user.telegramId,
          firstName: user.firstName,
          username: user.username,
        },
      });

      return ctx.reply(
        `✉️ <b>Send Individual Message</b>

Recipient: <b>${user.firstName}</b>
Username: @${user.username ?? "Not set"}

Please send the message you want to deliver to this user.`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback("❌ Cancel", "CANCEL_DIRECT_MESSAGE")],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error("Direct message initialization failed:", error);
      return ctx.reply("❌ Unable to prepare this message. Please try again.");
    }
  });

  // Confirm and send individual message
  bot.action("CONFIRM_DIRECT_MESSAGE", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized.", {
        show_alert: true,
      });
    }

    await ctx.answerCbQuery();

    const state = getAdminState(ctx.from.id);

    if (
      !state ||
      state.action !== "direct_message" ||
      state.step !== "CONFIRMING_DIRECT_MESSAGE"
    ) {
      return ctx.reply("❌ No pending individual message found.");
    }

    try {
      await ctx.telegram.copyMessage(
        state.recipient.telegramId,
        state.sourceChatId,
        state.sourceMessageId,
      );

      clearAdminState(ctx.from.id);

      return ctx.reply(
        `✅ Message delivered successfully!

Recipient: ${state.recipient.firstName}
Username: @${state.recipient.username ?? "Not set"}
Telegram ID: ${state.recipient.telegramId}`,
      );
    } catch (error) {
      console.error("Individual message delivery failed:", error);

      clearAdminState(ctx.from.id);

      return ctx.reply(
        "❌ Message delivery failed. The user may have blocked the bot or Telegram may have rejected the message.",
      );
    }
  });

  // Cancel individual message
  bot.action("CANCEL_DIRECT_MESSAGE", async (ctx) => {
    if (!isAdmin(ctx.from.id)) {
      return ctx.answerCbQuery("Unauthorized.", {
        show_alert: true,
      });
    }

    const state = getAdminState(ctx.from.id);

    if (state?.action === "direct_message") {
      clearAdminState(ctx.from.id);
    }

    await ctx.answerCbQuery("Message cancelled.");

    return ctx.reply("❌ Individual message cancelled.");
  });
}
