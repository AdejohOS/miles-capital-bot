import { isAdmin } from "../../config/admin.js";
import { AdminService } from "./admin.service.js";

import { setAdminState, getAdminState } from "./admin.state.js";

import { networkKeyboard } from "./admin.keyboard.js";
import { toMinorUnits } from "../../utils/money.js";
import { sendConfirmation } from "./admin.helpers.js";

import { AddressRepository } from "../address/address.repository.js";
import { UserRepository } from "../user/user.repository.js";
import { AdminLookupRepository } from "../lookup/lookup.repository.js";
import { userDetailsContent } from "../lookup/lookup.content.js";
import { userDetailsKeyboard } from "../user/user.keyboard.js";
import { directMessageConfirmationKeyboard } from "../lookup/lookup.keyboard.js";

export function registerAdminHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (!ctx.from || !isAdmin(ctx.from.id)) {
      return next();
    }

    const state = getAdminState(ctx.from.id);

    if (!state) {
      return next();
    }

    // Search user by username
    if (state.step === "SEARCH_USERNAME") {
      const username = ctx.message.text.trim();

      if (!username.startsWith("@") || username.length === 1) {
        return ctx.reply(
          "Please enter the user's full username, including @. Example: @username001",
        );
      }

      const user = await AdminService.findUser("username", username.slice(1));

      if (!user) {
        return ctx.reply("❌ User not found.");
      }

      setAdminState(ctx.from.id, {
        ...state,
        step: "ENTER_AMOUNT",
        user: {
          id: user.id,
          firstName: user.firstName,
          username: user.username,
          telegramId: user.telegramId,
        },
      });

      const actionText = state.action === "debit" ? "debit" : "credit";

      return ctx.reply(
        `<b>MILES CAPITAL</b>

✅ <b>User Found</b>

Name: ${user.firstName}
Username: @${user.username ?? "No Username"}
Telegram ID: ${user.telegramId}

Enter the amount to ${actionText} in USD.`,
        {
          parse_mode: "HTML",
          reply_markup: {
            force_reply: true,
          },
        },
      );
    }

    if (state.step === "SEARCH_ADDRESS") {
      const user = await AdminService.findUser(
        "address",
        ctx.message.text.trim(),
      );

      if (!user) {
        return ctx.reply("❌ Deposit address not found.");
      }

      setAdminState(ctx.from.id, {
        ...state,
        step: "ENTER_AMOUNT",
        user: {
          id: user.id,
          firstName: user.firstName,
          username: user.username,
          telegramId: user.telegramId,
        },
      });

      const actionText = state.action === "debit" ? "debit" : "credit";

      return ctx.reply(
        `<b>MILES CAPITAL</b>

✅ <b>User Found</b>

Name: ${user.firstName}
Username: @${user.username ?? "No Username"}
Telegram ID: ${user.telegramId}

Enter the amount to ${actionText} in USD.`,
        {
          parse_mode: "HTML",
          reply_markup: {
            force_reply: true,
          },
        },
      );
    }

    // Enter wallet credit amount
    if (state.step === "ENTER_AMOUNT") {
      const rawAmount = ctx.message.text.trim();

      let amount;

      try {
        amount = toMinorUnits(rawAmount);
      } catch {
        return ctx.reply(
          "❌ Enter a valid positive amount, e.g. 20, 20.50, or 100.75.",
        );
      }

      // Debits go directly to confirmation.
      if (state.action === "debit") {
        setAdminState(ctx.from.id, {
          ...state,
          amount,
          step: "CONFIRM",
          txHash: null,
          notes: null,
        });

        return sendConfirmation(ctx);
      }

      setAdminState(ctx.from.id, {
        ...state,
        amount,
        step: "ENTER_NETWORK",
        txHash: null,
        notes: null,
      });

      return ctx.reply(
        "<b>MILES CAPITAL</b>\n\n🌐 Select the deposit network for this wallet credit:",
        {
          parse_mode: "HTML",
          reply_markup: networkKeyboard().reply_markup,
        },
      );
    }

    if (state.step === "LOOKUP_USERNAME") {
      const username = ctx.message.text.trim();

      if (!username.startsWith("@") || username.length === 1) {
        return ctx.reply(
          "Please enter the user's full username, including @. Example: @skilz071",
        );
      }

      const user = await UserRepository.findByUsername(username.slice(1));
      const profile = user
        ? await AdminLookupRepository.getUserProfile(user.id)
        : null;

      if (!user) {
        return ctx.reply("❌ User not found.");
      }

      setAdminState(ctx.from.id, {
        user: profile,
      });

      return ctx.reply(userDetailsContent(profile), {
        parse_mode: "HTML",
        reply_markup: userDetailsKeyboard(profile).reply_markup,
      });
    }

    if (state.step === "LOOKUP_ADDRESS") {
      const walletAddress = ctx.message.text.trim();
      const address =
        await AddressRepository.findByWalletAddress(walletAddress);

      if (!address || !address.assignedUserId) {
        return ctx.reply("User not found for this address.");
      }

      const profile = await AdminLookupRepository.getUserProfile(
        address.assignedUserId,
      );

      if (!profile) {
        return ctx.reply("User not found for this address.");
      }

      setAdminState(ctx.from.id, {
        user: profile,
      });

      return ctx.reply(userDetailsContent(profile), {
        parse_mode: "HTML",
        reply_markup: userDetailsKeyboard(profile).reply_markup,
      });
    }

    return next();
  });
}
