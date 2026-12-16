import {
  setEscrowState,
  getEscrowState,
  clearEscrowState,
} from "./escrow.state.js";
import { escrowKeyboard, escrowUserResultKeyboard } from "./escrow.keyboard.js";
import { UserRepository } from "../user/user.repository.js";
import { EscrowService } from "./escrow.service.js";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { pendingEscrowsContent } from "./escrow.content.js";
import { pendingEscrowsKeyboard } from "./escrow.keyboard.js";
import { escrowDetailsContent } from "./escrow.content.js";
import { escrowDetailsKeyboard } from "./escrow.keyboard.js";
import { viewEscrowKeyboard } from "./escrow.keyboard.js";
import { escrowListContent } from "./escrow.content.js";
import { escrowListKeyboard } from "./escrow.keyboard.js";
import { escrowHistoryKeyboard } from "./escrow.keyboard.js";
import { escrowHistoryContent } from "./escrow.content.js";
import { setDisputeState } from "./escrow.dispute.state.js";
import { Markup } from "telegraf";
import { isAdmin } from "../../config/admin.js";
import { ESCROW_STATUS } from "../../utils/references.js";
import { adminEscrowKeyboard } from "../admin/admin.dispute.keyboard.js";

import { EscrowRepository } from "./escrow.repository.js";
import { EscrowRatingRepository } from "./escrow.rating.repository.js";
import { EscrowRatingService } from "./escrow.rating.service.js";
import { escrowRatingKeyboard, rateEscrowButton } from "./escrow.keyboard.js";

export function registerEscrowActions(bot) {
  bot.action("ESCROW_PANEL", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText("🤝 *Escrow Menu*", {
      parse_mode: "Markdown",
      reply_markup: escrowKeyboard().reply_markup,
    });
  });

  bot.action("CREATE_ESCROW", async (ctx) => {
    await ctx.answerCbQuery();

    setEscrowState(ctx.from.id, {
      step: "SELLER",
    });

    console.log("SET ESCROW:", ctx.from.id, getEscrowState(ctx.from.id));

    await ctx.reply(
      "🔎 Find a seller to create an escrow deal with.\n\nEnter the seller's Telegram username, including @. Example: @username001",
      {
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  // Start searching for a registered Miles Capital user.
  bot.action("SEARCH_ESCROW_USER", async (ctx) => {
    await ctx.answerCbQuery();

    setEscrowState(ctx.from.id, {
      step: "SEARCH_USER",
    });

    await ctx.reply(
      "🔎 Find a user to create an escrow deal with.\n\nEnter their Telegram username, including @. Example: @seller123",
      {
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  // Select the user found by the search.
  bot.action("SELECT_ESCROW_SELLER", async (ctx) => {
    await ctx.answerCbQuery();

    const state = getEscrowState(ctx.from.id);

    if (!state || state.step !== "SEARCH_RESULT" || !state.seller) {
      return ctx.reply(
        "Your search session has expired. Please search for the user again.",
      );
    }

    // Fetch the latest seller record
    const seller = await UserRepository.findById(state.seller.id);

    if (!seller) {
      return ctx.reply("❌ This user could not be found.");
    }

    if (seller.status === "banned") {
      clearEscrowState(ctx.from.id);

      return ctx.reply(
        "🚫 <b>Escrow Unavailable</b>\n\nThe user you are trying to trade with has been banned from Miles Capital.",
        { parse_mode: "HTML" },
      );
    }

    if (String(seller.telegramId) === String(ctx.from.id)) {
      return ctx.reply("You cannot create a deal with yourself.");
    }

    setEscrowState(ctx.from.id, {
      ...state,
      step: "AMOUNT",
      seller,
    });

    await ctx.reply(
      `🤝 Creating a deal with @${seller.username}.\n\nEnter the deal amount.`,
      {
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  // Cancel the search.
  bot.action("CANCEL_ESCROW_SEARCH", async (ctx) => {
    await ctx.answerCbQuery();

    clearEscrowState(ctx.from.id);

    await ctx.editMessageText("User search cancelled.", {
      reply_markup: escrowKeyboard().reply_markup,
    });
  });

  bot.action("CONFIRM_ESCROW", async (ctx) => {
    await ctx.answerCbQuery();

    const state = getEscrowState(ctx.from.id);

    if (!state || !state.seller || state.step !== "CONFIRM") {
      return ctx.reply(
        "Your escrow session has expired or is already being processed. Please check your deals.",
      );
    }

    setEscrowState(ctx.from.id, {
      ...state,
      step: "CREATING",
    });

    try {
      const buyer = await UserRepository.findByTelegramId(ctx.from.id);
      const seller = await UserRepository.findById(state.seller.id);

      if (!buyer) {
        return ctx.reply("Your Miles Capital account could not be found.");
      }

      if (buyer.status === "banned") {
        clearEscrowState(ctx.from.id);
        return ctx.reply(
          "🚫 Your account has been banned. You cannot create escrow deals.",
        );
      }

      if (!seller || seller.status === "banned") {
        clearEscrowState(ctx.from.id);

        return ctx.reply(
          "🚫 <b>Escrow Unavailable</b>\n\nThe user you are trying to trade with has been banned from Miles Capital.\n\nPlease choose another trading partner.",
          { parse_mode: "HTML" },
        );
      }

      if (String(seller.telegramId) === String(ctx.from.id)) {
        return ctx.reply("You cannot create an escrow with yourself.");
      }

      const escrow = await EscrowService.create({
        buyerId: buyer.id,
        sellerId: seller.id,
        amount: state.amount,
        title: state.title,
        description: state.description,
      });

      clearEscrowState(ctx.from.id);

      const buyerFee = Number(escrow.buyerFee ?? 0);
      const sellerFee = Number(escrow.sellerFee ?? 0);
      const totalLocked = Number(escrow.amount) + buyerFee;
      const sellerPayout = Number(escrow.amount) - sellerFee;

      await ctx.editMessageText(
        `✅ <b>Deal Created Successfully</b>

<b>Deal Number</b>
<code>${escrow.escrowNumber}</code>

<b>Status</b>
<b>${escrow.status.toUpperCase()}</b>

━━━━━━━━━━━━━━
<b>💰 PAYMENT SUMMARY</b>

Original Deal: $${formatMoney(fromMinorUnits(escrow.amount))}
Buyer Fee: $${formatMoney(fromMinorUnits(buyerFee))}

<b>🔒 Total Locked: $${formatMoney(fromMinorUnits(totalLocked))}</b>

Expected Seller Payout:
<b>$${formatMoney(fromMinorUnits(sellerPayout))}</b>

━━━━━━━━━━━━━━
Your funds have been securely locked.

Waiting for the seller to accept.`,
        {
          parse_mode: "HTML",
          reply_markup: escrowKeyboard().reply_markup,
        },
      );

      const details = await EscrowService.getEscrow(escrow.id);

      await ctx.telegram.sendMessage(
        details.sellerTelegramId,
        `<b>🤝 New Deal Request</b>

<b>Deal</b>
<code>${details.escrowNumber}</code>

📨 <b>From</b> @${details.buyerUsername}
💰 <b>Original Deal Amount:</b> $${formatMoney(fromMinorUnits(details.amount))}
💸 <b>Seller Fee (2.5%):</b> $${formatMoney(fromMinorUnits(details.sellerFee ?? 0))}
<b>Expected Payout:</b> $${formatMoney(fromMinorUnits(Number(details.amount) - Number(details.sellerFee ?? 0)))}
📦 <b>Item</b> ${details.title}

📝 <b>Description</b>
<blockquote>${details.description}</blockquote>

The buyer's funds have already been secured.

Please review the deal before accepting.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );
    } catch (error) {
      console.error("Miles Capital escrow creation error:", error);

      const currentState = getEscrowState(ctx.from.id);

      if (currentState?.step === "CREATING") {
        setEscrowState(ctx.from.id, {
          ...currentState,
          step: "CONFIRM",
        });
      }

      await ctx.reply(
        error.message || "Unable to create this deal. Please try again.",
      );
    }
  });

  bot.action("CANCEL_ESCROW", async (ctx) => {
    await ctx.answerCbQuery();

    clearEscrowState(ctx.from.id);

    await ctx.editMessageText("❌ Deal creation cancelled.");
  });

  bot.action(/^CANCEL_PENDING_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const escrow = await EscrowService.cancelPending(
        ctx.match[1],
        ctx.from.id,
      );

      const details = await EscrowService.getEscrow(escrow.id);

      await ctx.editMessageText(
        `<b>Deal Cancelled</b>

Your locked funds have been refunded to your wallet.`,
        {
          parse_mode: "HTML",
        },
      );

      // Notify seller if possible
      try {
        await ctx.telegram.sendMessage(
          details.sellerTelegramId,
          `<b>Deal Cancelled</b>

The buyer cancelled this deal before acceptance.`,
          {
            parse_mode: "HTML",
            reply_markup: viewEscrowKeyboard(details.id).reply_markup,
          },
        );
      } catch (err) {
        console.error(
          `Failed to notify seller (${details.sellerTelegramId}):`,
          err.description || err.message,
        );
      }
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action(/^ACCEPT_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const escrowId = ctx.match[1];

      const seller = await UserRepository.findByTelegramId(ctx.from.id);

      const escrow = await EscrowService.acceptEscrow(escrowId, seller.id);

      const details = await EscrowService.getEscrow(escrow.id);

      await ctx.editMessageText(escrowDetailsContent(details), {
        parse_mode: "HTML",
        reply_markup: escrowDetailsKeyboard(details, ctx.from.id).reply_markup,
      });

      await ctx.telegram.sendMessage(
        details.buyerTelegramId,
        `<b>✅ Deal Accepted</b>

The seller has accepted your deal.

Funds are locked and the deal is now active.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action(/^REJECT_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const seller = await UserRepository.findByTelegramId(ctx.from.id);

      const escrow = await EscrowService.reject(ctx.match[1], seller.id);

      const details = await EscrowService.getEscrow(escrow.id);

      await ctx.editMessageText(escrowDetailsContent(details), {
        parse_mode: "HTML",
        reply_markup: escrowDetailsKeyboard(details, ctx.from.id).reply_markup,
      });

      await ctx.telegram.sendMessage(
        details.buyerTelegramId,
        `<b>❌ Deal Rejected</b>

The seller declined this deal request.

Your locked funds have been refunded to your wallet.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action("ESCROW_PENDING", async (ctx) => {
    await ctx.answerCbQuery();

    const escrows = await EscrowService.getPending(ctx.from.id);

    await ctx.editMessageText(pendingEscrowsContent(escrows), {
      parse_mode: "HTML",
      reply_markup: pendingEscrowsKeyboard(escrows).reply_markup,
    });
  });

  bot.action(/^VIEW_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const escrowId = ctx.match[1];

    const escrow = await EscrowService.getEscrow(escrowId);

    if (!escrow) {
      return ctx.reply("Deal not found.");
    }

    let keyboard;

    if (isAdmin(ctx.from.id) && escrow.status === ESCROW_STATUS.DISPUTED) {
      keyboard = adminEscrowKeyboard(escrow);
    } else {
      keyboard = escrowDetailsKeyboard(escrow, ctx.from.id);
    }

    await ctx.editMessageText(escrowDetailsContent(escrow), {
      parse_mode: "HTML",
      reply_markup: keyboard.reply_markup,
    });
  });

  bot.action(
    /^DELIVER_ESCROW:(.+)$/,

    async (ctx) => {
      await ctx.answerCbQuery();

      try {
        const escrow = await EscrowService.deliver(ctx.match[1], ctx.from.id);

        const details = await EscrowService.getEscrow(escrow.id);

        await ctx.telegram.sendMessage(
          details.buyerTelegramId,

          `<b>📦 Item Delivered</b>

The seller has marked the item as delivered.

Please inspect it carefully before releasing payment.`,

          {
            parse_mode: "HTML",

            reply_markup: viewEscrowKeyboard(details.id).reply_markup,
          },
        );

        await ctx.editMessageText(escrowDetailsContent(details), {
          parse_mode: "HTML",
          reply_markup: escrowDetailsKeyboard(details, ctx.from.id)
            .reply_markup,
        });
      } catch (error) {
        console.error(error);

        await ctx.reply(error.message);
      }
    },
  );

  bot.action(/^RELEASE_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const escrow = await EscrowService.release(ctx.match[1], ctx.from.id);

      const details = await EscrowService.getEscrow(escrow.id);

      // Notify the buyer
      await ctx.editMessageText(
        `🎉 <b>Payment Released</b>

The seller has been paid successfully.

Deal completed.`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [rateEscrowButton(escrow.id, "⭐ Rate Seller")],
            [Markup.button.callback("📜 Completed Deals", "ESCROW_COMPLETED")],
          ]).reply_markup,
        },
      );

      // Notify the seller
      await ctx.telegram.sendMessage(
        details.sellerTelegramId,
        `<b>🎉 Payment Released</b>

The buyer has released the deal.

💰 <b>$${formatMoney(fromMinorUnits(details.amount))}</b>

The funds have been credited to your wallet.

You can now rate the buyer for this completed deal.`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [rateEscrowButton(details.id, "⭐ Rate Buyer")],
            [Markup.button.callback("📜 Completed Deals", "ESCROW_COMPLETED")],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error("Failed to release escrow:", error);

      await ctx.reply(
        error.message || "Unable to release the payment. Please try again.",
      );
    }
  });

  bot.action(/^ESCROW_LIST:(.+):(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const status = ctx.match[1];

    const page = Number(ctx.match[2]);

    const data = await EscrowService.listByStatus(ctx.from.id, status, page);

    const totalPages = Math.ceil(data.total / data.limit);

    await ctx.editMessageText(
      escrowListContent(
        status,
        data.escrows,
        data.page,
        data.total,
        data.limit,
      ),
      {
        parse_mode: "HTML",

        reply_markup: escrowListKeyboard(
          status,
          data.page,
          totalPages,
          data.escrows,
        ).reply_markup,
      },
    );
  });

  bot.action(/^ESCROW_ACTIVE:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const page = Number(ctx.match[1]);

    const data = await EscrowService.getActive(ctx.from.id, page);

    const totalPages = Math.ceil(data.total / data.limit);

    await ctx.editMessageText(
      escrowListContent(
        "🔒 Active Deals",
        data.escrows,
        data.page,
        data.total,
        data.limit,
      ),
      {
        parse_mode: "HTML",
        reply_markup: escrowListKeyboard(
          "active",
          data.page,
          totalPages,
          data.escrows,
        ).reply_markup,
      },
    );
  });

  bot.action(
    "ESCROW_HISTORY",

    async (ctx) => {
      await ctx.answerCbQuery();

      const summary = await EscrowService.getHistorySummary(ctx.from.id);

      await ctx.editMessageText(
        escrowHistoryContent(summary),

        {
          parse_mode: "HTML",

          reply_markup: escrowHistoryKeyboard().reply_markup,
        },
      );
    },
  );

  bot.action(/^DISPUTE_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    setDisputeState(ctx.from.id, {
      escrowId: ctx.match[1],
      step: "REASON",
    });

    await ctx.reply(
      `⚖️ <b>Open Dispute</b>

Tell us why you are opening this dispute.

Examples:

• Seller accepted but has not delivered
• Item not delivered
• Wrong item received
• Item damaged
• Buyer/Seller is not following the agreement`,
      {
        parse_mode: "HTML",
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  bot.action(/^ADMIN_RELEASE_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const details = await EscrowService.adminRelease(
        ctx.match[1],
        ctx.from.id,
      );

      await ctx.editMessageText(
        `✅ <b>Dispute Resolved</b>

Funds have been released to the seller.`,
        {
          parse_mode: "HTML",
        },
      );

      // Notify Buyer
      await ctx.telegram.sendMessage(
        details.buyerTelegramId,
        `✅ <b>Dispute Resolved</b>

The dispute has been reviewed.

The funds have been released to the seller.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );

      // Notify Seller
      await ctx.telegram.sendMessage(
        details.sellerTelegramId,
        `🎉 <b>Dispute Resolved</b>

The administrator ruled in your favour.

The deal funds have been credited to your wallet.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action(/^ADMIN_REFUND_ESCROW:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const details = await EscrowService.adminRefund(
        ctx.match[1],
        ctx.from.id,
      );

      await ctx.editMessageText(
        `↩ <b>Dispute Resolved</b>

The buyer has been refunded.`,
        {
          parse_mode: "HTML",
        },
      );

      // Notify Buyer
      await ctx.telegram.sendMessage(
        details.buyerTelegramId,
        `🎉 <b>Dispute Resolved</b>

The administrator ruled in your favour.

Your deal funds have been refunded to your wallet.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );

      // Notify Seller
      await ctx.telegram.sendMessage(
        details.sellerTelegramId,
        `⚖️ <b>Dispute Resolved</b>

The administrator ruled in favour of the buyer.

The deal has been refunded.`,
        {
          parse_mode: "HTML",
          reply_markup: viewEscrowKeyboard(details.id).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action(/^RATE_ESCROW:([0-9a-f-]+)$/i, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const escrow = await EscrowRepository.findById(ctx.match[1]);

      if (!escrow) {
        return ctx.reply("Escrow not found.");
      }

      if (escrow.status !== ESCROW_STATUS.COMPLETED) {
        return ctx.reply("Only completed escrows can be rated.");
      }

      const user = await UserRepository.findByTelegramId(ctx.from.id);

      if (!user) {
        return ctx.reply("Your Miles Capital account could not be found.");
      }

      let reviewedUserId;

      if (escrow.buyerId === user.id) {
        reviewedUserId = escrow.sellerId;
      } else if (escrow.sellerId === user.id) {
        reviewedUserId = escrow.buyerId;
      } else {
        return ctx.reply("You did not participate in this escrow.");
      }

      const existing = await EscrowRatingRepository.findByEscrowAndReviewer(
        escrow.id,
        user.id,
      );

      if (existing) {
        return ctx.reply("⭐ You have already rated this escrow.");
      }

      return ctx.reply(
        `⭐ <b>Rate Your Escrow Experience</b>

Escrow: <code>${escrow.escrowNumber}</code>

How would you rate your experience with the other participant?`,
        {
          parse_mode: "HTML",
          reply_markup: escrowRatingKeyboard(escrow.id).reply_markup,
        },
      );
    } catch (error) {
      console.error("Failed to open escrow rating:", error);
      return ctx.reply("Unable to open the rating form. Please try again.");
    }
  });

  bot.action(/^SUBMIT_ESCROW_RATING:([0-9a-f-]+):([1-5])$/i, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const user = await UserRepository.findByTelegramId(ctx.from.id);

      if (!user) {
        return ctx.reply("Your Miles Capital account could not be found.");
      }

      const [, escrowId, ratingValue] = ctx.match;

      await EscrowRatingService.submit({
        escrowId,
        reviewerId: user.id,
        rating: Number(ratingValue),
      });

      await ctx.editMessageText(
        `⭐ <b>Rating Submitted Successfully!</b>

You rated your escrow experience ${ratingValue}/5 stars.

Thank you for helping build trust on Miles Capital!`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback("🏠 Back to Main Menu", "MAIN_MENU")],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error("Failed to submit escrow rating:", error);

      await ctx.reply(
        error.message || "Unable to submit your rating. Please try again.",
        {
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback("🏠 Back to Main Menu", "MAIN_MENU")],
          ]).reply_markup,
        },
      );
    }
  });
}
