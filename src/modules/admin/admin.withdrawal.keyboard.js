import { Markup } from "telegraf";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { WITHDRAWAL_STATUS } from "../../utils/references.js";
import { styledButton } from "../../utils/telegram.js";

export function adminWithdrawalMenuKeyboard() {
  return Markup.inlineKeyboard([
    [styledButton("🟡 Pending", "ADMIN_WITHDRAWAL_LIST:pending:1", "primary")],
    [
      styledButton(
        "✅ Completed",
        "ADMIN_WITHDRAWAL_LIST:completed:1",
        "success",
      ),
    ],
    [styledButton("❌ Rejected", "ADMIN_WITHDRAWAL_LIST:rejected:1", "danger")],
    [styledButton("⬅ Back", "ADMIN_PANEL", "primary")],
  ]);
}

export function withdrawalListKeyboard(status, page, totalPages, withdrawals) {
  const buttons = [];

  for (const withdrawal of withdrawals) {
    buttons.push([
      styledButton(
        `${withdrawal.reference} • $${formatMoney(
          fromMinorUnits(withdrawal.amount),
        )}`,
        `ADMIN_VIEW_WITHDRAWAL:${withdrawal.id}`,
        "primary",
      ),
    ]);
  }

  const nav = [];

  if (page > 1) {
    nav.push(
      styledButton(
        "⬅ Previous",
        `ADMIN_WITHDRAWAL_LIST:${status}:${page - 1}`,
        "primary",
      ),
    );
  }

  if (page < totalPages) {
    nav.push(
      styledButton(
        "Next ➡",
        `ADMIN_WITHDRAWAL_LIST:${status}:${page + 1}`,
        "primary",
      ),
    );
  }

  if (nav.length) buttons.push(nav);

  buttons.push([
    styledButton("🏠 Withdrawal Menu", "ADMIN_WITHDRAWALS", "primary"),
  ]);

  return Markup.inlineKeyboard(buttons);
}

export function adminWithdrawalDetailsKeyboard(withdrawal) {
  const buttons = [];

  if (withdrawal.status === WITHDRAWAL_STATUS.PENDING) {
    buttons.push([
      styledButton(
        "💸 Mark as Paid",
        `ADMIN_MARK_PAID:${withdrawal.id}`,
        "success",
      ),
    ]);

    buttons.push([
      styledButton(
        "❌ Reject Withdrawal",
        `ADMIN_REJECT_WITHDRAWAL:${withdrawal.id}`,
        "danger",
      ),
    ]);
  }

  buttons.push([
    styledButton(
      "⬅ Back",
      `ADMIN_WITHDRAWAL_LIST:${withdrawal.status}:1`,
      "primary",
    ),
  ]);

  return Markup.inlineKeyboard(buttons);
}
