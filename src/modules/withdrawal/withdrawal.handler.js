import { WalletAddressService } from "../wallet/wallet.address.service.js";
import { getWithdrawalState, setWithdrawalState } from "./withdrawal.state.js";
import {
  withdrawalConfirmKeyboard,
  withdrawalNetworkKeyboard,
} from "./withdrawal.keyboard.js";
import { withdrawalConfirmationContent } from "./withdrawal.content.js";
import { toMinorUnits } from "../../utils/money.js";
import { UserRepository } from "../user/user.repository.js";
import { AdminSettingsService } from "../settings/settings.service.js";

function formatUsd(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function registerWithdrawalHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (ctx.chat.type !== "private") {
      return next();
    }

    const state = getWithdrawalState(ctx.from.id);

    if (!state) {
      return next();
    }

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (!user) {
      return ctx.reply("User not found. Please try again.");
    }

    if (state.step === "AMOUNT") {
      let amount;

      try {
        amount = toMinorUnits(ctx.message.text.trim());
      } catch {
        return ctx.reply("Invalid amount. Please enter a valid amount in USD.");
      }

      const minimumWithdrawal =
        await AdminSettingsService.getMinimumWithdrawal();

      if (amount < minimumWithdrawal) {
        return ctx.reply(
          `The minimum withdrawal amount is ${formatUsd(minimumWithdrawal)}. Please enter another amount.`,
        );
      }

      setWithdrawalState(ctx.from.id, {
        step: "NETWORK",
        amount,
      });

      return ctx.reply("Select your withdrawal network:", {
        reply_markup: withdrawalNetworkKeyboard().reply_markup,
      });
    }

    if (state.step === "ADDRESS") {
      const address = ctx.message.text.trim();

      if (!address) {
        return ctx.reply("Invalid wallet address. Please try again.");
      }

      await WalletAddressService.save(user.id, state.network, address);

      const updatedState = {
        ...state,
        address,
        step: "CONFIRM",
      };

      setWithdrawalState(ctx.from.id, updatedState);

      return ctx.reply(withdrawalConfirmationContent(updatedState), {
        parse_mode: "HTML",
        reply_markup: withdrawalConfirmKeyboard().reply_markup,
      });
    }

    return next();
  });
}
