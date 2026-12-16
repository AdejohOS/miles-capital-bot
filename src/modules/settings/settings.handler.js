import { isAdmin } from "../../config/admin.js";
import {
  getSettingsState,
  clearSettingsState,
} from "../settings/settings.state.js";

import { AdminSettingsService } from "./settings.service.js";
import { transactionLimitsContent } from "./settings.content.js";
import { transactionLimitsKeyboard } from "./settings.keyboard.js";

export function registerSettingsHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (!isAdmin(ctx.from.id)) {
      return next();
    }

    const state = getSettingsState(ctx.from.id);

    if (
      !state ||
      state.action !== "transaction_limit" ||
      !["ENTER_MINIMUM_DEPOSIT", "ENTER_MINIMUM_WITHDRAWAL"].includes(
        state.step,
      )
    ) {
      return next();
    }

    const amount = Number(ctx.message.text.trim());

    if (!Number.isFinite(amount) || amount <= 0) {
      return ctx.reply(
        "❌ Invalid amount.\n\nPlease enter a valid USD amount greater than zero.\n\nExample: 50",
      );
    }

    try {
      if (state.step === "ENTER_MINIMUM_DEPOSIT") {
        await AdminSettingsService.setMinimumDeposit(amount);
      } else {
        await AdminSettingsService.setMinimumWithdrawal(amount);
      }

      clearSettingsState(ctx.from.id);

      const limits = await AdminSettingsService.getTransactionLimits();

      return ctx.reply(
        `✅ Transaction limit updated successfully.\n\n${transactionLimitsContent(limits)}`,
        {
          parse_mode: "HTML",
          reply_markup: transactionLimitsKeyboard().reply_markup,
        },
      );
    } catch (error) {
      console.error("Transaction limit update error:", error);

      return ctx.reply(
        `❌ Unable to update the transaction limit.\n\n${error.message}\n\nPlease try again.`,
      );
    }
  });
}
