import { Markup } from "telegraf";

export function adminSupportSettingsKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        "✏️ Edit Support Username",
        "ADMIN_EDIT_SUPPORT_USERNAME",
      ),
    ],
    [
      Markup.button.callback(
        "👥 Update Community Link",
        "ADMIN_EDIT_COMMUNITY_LINK",
      ),
    ],

    [Markup.button.callback("⬅ Back to Admin", "ADMIN_PANEL")],
  ]);
}
export const transactionLimitsKeyboard = () =>
  Markup.inlineKeyboard([
    [Markup.button.callback("💳 Minimum Deposit", "ADMIN_SET_MIN_DEPOSIT")],
    [
      Markup.button.callback(
        "💸 Minimum Withdrawal",
        "ADMIN_SET_MIN_WITHDRAWAL",
      ),
    ],
    [Markup.button.callback("⬅️ Back to Admin Panel", "ADMIN_PANEL")],
  ]);
