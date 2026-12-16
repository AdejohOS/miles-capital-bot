import { ProfileService } from "./profile.service.js";
import { profileMessage } from "./profile.content.js";
import { Markup } from "telegraf";

export function registerProfileActions(bot) {
  bot.action("PROFILE", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const profile = await ProfileService.getProfile(ctx.from);
      const message = profileMessage(profile);

      await ctx.editMessageText(message, {
        parse_mode: "HTML",
        reply_markup: Markup.inlineKeyboard([
          [Markup.button.callback("⬅️ Back to Main Menu", "MAIN_MENU")],
        ]).reply_markup,
      });
    } catch (error) {
      console.error("Miles Capital Profile Error:", error);

      await ctx.reply("Unable to load your profile. Please try again.");
    }
  });
}
