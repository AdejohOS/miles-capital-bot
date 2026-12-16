import { Markup } from "telegraf";

export function supportKeyboard(supportLink, channelLink) {
  return Markup.inlineKeyboard([
    [Markup.button.url("💬 Contact Support", supportLink)],

    [Markup.button.callback("🏠 Back to Main Menu", "MAIN_MENU")],
  ]);
}
