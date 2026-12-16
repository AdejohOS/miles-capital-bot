import { formatMoney, fromMinorUnits } from "../../utils/money.js";

export function userLookupContent() {
  return `👥 <b>User Lookup</b>

Choose how you would like to search for a user.`;
}

export function userDetailsContent(user) {
  return `👤 <b>User Profile</b>
━━━━━━━━━━━━━━━━━━
👤 <b>Name:</b> ${user.firstName}
📛 <b>Username:</b> ${user.username ? `@${user.username}` : "Not Set"}
🆔 <b>Telegram ID:</b> <code>${user.telegramId}</code>

💰 <b>Wallet</b>
Available:<b> $${formatMoney(fromMinorUnits(user.availableBalance ?? 0))}</b>
Locked:<b> $${formatMoney(fromMinorUnits(user.lockedBalance ?? 0))}</b>
Total:<b> $${formatMoney(fromMinorUnits(Number(user.availableBalance ?? 0) + Number(user.lockedBalance ?? 0)))}</b>

🛡 <b>Account</b>
Joined: ${new Date(user.createdAt).toLocaleDateString()}`;
}

export function lockedFundsContent(result) {
  const { summary, wallet, issues } = result;

  const formatAmount = (amount) =>
    `$${formatMoney(fromMinorUnits(amount ?? 0))}`;

  const difference = summary.difference ?? 0;

  return `🔍 <b>Locked Funds Investigation</b>
━━━━━━━━━━━━━━━━━━

💰 <b>Wallet</b>
Available: ${formatAmount(wallet.availableBalance)}
Actual Locked: ${formatAmount(wallet.actualLockedBalance)}

📊 <b>Reconciliation</b>
Expected Locked: ${formatAmount(summary.expectedLockedAmount)}
Difference: ${formatAmount(difference)}
Unresolved: ${formatAmount(summary.unresolvedAmount)}

📁 <b>Active Records</b>
Escrows: ${summary.activeEscrows}
Orders: ${summary.activeOrders}
Withdrawals: ${summary.pendingWithdrawals}

⚠️ <b>Findings:</b> ${summary.issueCount}

${
  issues.length
    ? issues
        .slice(0, 10)
        .map(
          (issue, index) =>
            `${index + 1}. <b>${issue.severity.toUpperCase()}</b>\n${issue.message}`,
        )
        .join("\n\n")
    : "✅ No discrepancies detected."
}

━━━━━━━━━━━━━━━━━━
<i>This investigation does not modify wallet balances.</i>`;
}
