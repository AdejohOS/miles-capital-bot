import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { escapeHtml } from "../../utils/telegram.js";

export function userTransactionsContent(
  user,
  transactions,
  page,
  total,
  limit,
) {
  const displayName = user.username
    ? `@${user.username}`
    : (user.firstName ?? "Unknown");
  const escapedDisplayName = escapeHtml(displayName);

  if (!transactions.length) {
    return `<b>📜 Transaction History</b>
━━━━━━━━━━━━━━━━━━
👤 <b>User</b>
${escapedDisplayName}
━━━━━━━━━━━━━━━━━━
No transactions found.`;
  }
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  let text = `<b>📜 Transaction History</b>
━━━━━━━━━━━━━━━━━━
👤 <b>User</b>
${escapedDisplayName}
Showing ${start}-${end} of ${total}

`;
  for (const transaction of transactions) {
    const amount = Number(transaction.amount);

    const isCredit =
      transaction.type === "deposit" ||
      transaction.type === "credit" ||
      transaction.type === "admin_credit";

    const sign = isCredit ? "+" : "-";

    text += `━━━━━━━━━━━━━━━━━━
${isCredit ? "💰" : "💸"} <b>${escapeHtml(transaction.type.toUpperCase())}</b>
<b>Amount:</b> ${sign}$${formatMoney(fromMinorUnits(Math.abs(amount)))}
<b>Before:</b> $${formatMoney(fromMinorUnits(transaction.balanceBefore))}
<b>After:</b> $${formatMoney(fromMinorUnits(transaction.balanceAfter))}

<b>Status:</b> ${escapeHtml(transaction.status)}
`;

    if (transaction.reference) {
      text += `
<b>Reference:</b> <code>${escapeHtml(transaction.reference)}</code>
`;
    }
    if (transaction.notes) {
      text += `
<b>Notes:</b> ${escapeHtml(transaction.notes)}
`;
    }
    text += `
<b>Date:</b> ${new Date(transaction.createdAt).toLocaleString()}
`;
  }

  return text;
}
