import { mainKeyboard } from "../../bot/keyboards/main.keyboard.js";
import { welcomeMessage } from "../../content/welcome.js";
import { clearUserStates } from "./clear-user-states.js";

export function registerNavigationActions(bot) {
  bot.action("MAIN_MENU", async (ctx) => {
    await ctx.answerCbQuery();
    clearUserStates(ctx.from.id);

    try {
      const keyboard = await mainKeyboard(ctx.from.id);

      await ctx.editMessageText(welcomeMessage(ctx.from.first_name), {
        parse_mode: "HTML",
        ...keyboard,
      });
    } catch (error) {
      console.error("Miles Capital navigation error:", error);

      await ctx.reply("Unable to open the main menu. Please try again.");
    }
  });
}
