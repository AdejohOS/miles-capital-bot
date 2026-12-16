import { Markup } from "telegraf";
import { styledButton } from "../../utils/telegram.js";

export function withdrawalMenuKeyboard() {
  return Markup.inlineKeyboard([
    [styledButton("💸 New Withdrawal", "WITHDRAW", "success")],
    [styledButton("📍 Saved Addresses", "SAVED_ADDRESSES", "primary")],
    [styledButton("📜 Withdrawal History", "WITHDRAW_HISTORY", "primary")],
    [styledButton("⬅️ Back to Main Menu", "MAIN_MENU", "primary")],
  ]);
}

export function withdrawalConfirmKeyboard() {
  return Markup.inlineKeyboard([
    [styledButton("✅ Confirm Withdrawal", "WITHDRAW_CONFIRM", "success")],
    [styledButton("✏️ Change Address", "CHANGE_WITHDRAW_ADDRESS", "primary")],
    [styledButton("❌ Cancel", "CANCEL_WITHDRAWAL", "danger")],
  ]);
}

export function withdrawalNetworkKeyboard() {
  return Markup.inlineKeyboard([
    [styledButton("₿ Bitcoin (BTC)", "WITHDRAW_NETWORK:BTC", "primary")],
    [styledButton("₮ USDT (TRC20)", "WITHDRAW_NETWORK:TRC20", "primary")],
    [styledButton("⬅️ Back to Wallet", "WALLET", "primary")],
  ]);
}

export function withdrawalHistoryKeyboard(page, totalPages) {
  const buttons = [];
  const navigation = [];

  if (page > 1) {
    navigation.push(
      styledButton(
        "⬅️ Previous",
        `WITHDRAW_HISTORY_PAGE:${page - 1}`,
        "primary",
      ),
    );
  }

  if (page < totalPages) {
    navigation.push(
      styledButton("Next ➡️", `WITHDRAW_HISTORY_PAGE:${page + 1}`, "primary"),
    );
  }

  if (navigation.length) {
    buttons.push(navigation);
  }

  buttons.push([
    styledButton("⬅️ Back to Withdrawals", "WITHDRAWAL_MENU", "primary"),
  ]);

  return Markup.inlineKeyboard(buttons);
}
