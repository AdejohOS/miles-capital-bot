import { Markup } from "telegraf";

export function userLookupKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("👤 Username", "LOOKUP_USERNAME"),
      Markup.button.callback("🏦 Address", "LOOKUP_ADDRESS"),
    ],
    [Markup.button.callback("⬅ Back", "ADMIN_PANEL")],
  ]);
}
export function userProfileKeyboard(userId) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        "🔍 Investigate Locked Funds",
        `INVESTIGATE_LOCKED:${userId}`,
      ),
    ],

    [Markup.button.callback("⬅ Back", "USER_LOOKUP")],
  ]);
}

export function directMessageConfirmationKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("✅ Send Message", "CONFIRM_DIRECT_MESSAGE"),
      Markup.button.callback("❌ Cancel", "CANCEL_DIRECT_MESSAGE"),
    ],
  ]);
}
