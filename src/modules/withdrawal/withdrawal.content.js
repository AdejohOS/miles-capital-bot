import { formatMoney, fromMinorUnits } from "../../utils/money.js";

function maskAddress(address) {
  if (!address || address.length < 12) {
    return address;
  }

  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

export function withdrawalConfirmationContent(state) {
  const amount = `$${formatMoney(fromMinorUnits(state.amount))}`;

  return `
<b>💸 Confirm Withdrawal</b>
━━━━━━━━━━━━━━

<b>Amount</b>
💰 ${amount}

<b>Network</b>
${state.network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)"}

<b>Wallet Address</b>
<pre>${maskAddress(state.address)}</pre>

Please review your withdrawal details before confirming.
`;
}

export function withdrawalMenuContent(wallet) {
  const availableBalance = `$${formatMoney(
    fromMinorUnits(wallet?.availableBalance ?? 0),
  )}`;

  return `
<b>💸 Miles Capital Withdrawals</b>
━━━━━━━━━━━━━━

<b>Available Balance</b>
💰 ${availableBalance}

Choose your preferred withdrawal network.
`;
}

export function withdrawalHistoryContent(withdrawals, page, totalPages) {
  if (!withdrawals.length) {
    return `
<b>📜 Withdrawal History</b>
━━━━━━━━━━━━━━

You have no withdrawal history yet.
`;
  }

  const records = withdrawals.map((withdrawal, index) => {
    const amount = `$${formatMoney(fromMinorUnits(withdrawal.amount))}`;

    const status = String(withdrawal.status || "pending").toUpperCase();

    const network =
      withdrawal.network === "BTC"
        ? "Bitcoin (BTC)"
        : withdrawal.network === "TRC20"
          ? "USDT (TRC20)"
          : withdrawal.network;

    const date = new Date(withdrawal.createdAt).toLocaleString("en-US");

    return `
<b>${index + 1}. ${amount}</b>
<b>Reference:</b>
<code>${withdrawal.reference}</code>

<b>Network:</b> ${network}
<b>Status:</b> ${status}
<b>Date:</b> ${date}
`;
  });

  return `
<b>📜 Miles Capital | Withdrawal History</b>
━━━━━━━━━━━━━━
${records.join("\n")}
━━━━━━━━━━━━━━
Page ${page} / ${totalPages}
`;
}
