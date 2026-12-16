import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { escapeHtml } from "../../utils/telegram.js";

function escrowStatusLabel(status) {
  const labels = {
    pending: "🟡 Pending",
    pending_seller: "🟡 Pending Seller",
    accepted: "🔵 Accepted",
    active: "🔒 Active",
    shipped: "📦 Shipped",
    delivered: "📬 Delivered",
    completed: "✅ Completed",
    cancelled: "⏳ Cancelled",
    rejected: "❌ Rejected",
    disputed: "⚖️ Disputed",
  };

  return (
    labels[String(status).toLowerCase()] ||
    escapeHtml(String(status).replace(/_/g, " "))
  );
}

function formatUsd(cents) {
  return `$${formatMoney(fromMinorUnits(Number(cents ?? 0)))}`;
}

export function escrowConfirmation(state) {
  const sellerName = state.seller.username
    ? `@${escapeHtml(state.seller.username)}`
    : escapeHtml(state.seller.firstName || "Seller");

  const amount = Number(state.amount);
  const buyerFee = Math.round(amount * 0.025);
  const sellerFee = Math.round(amount * 0.025);
  const totalLocked = amount + buyerFee;
  const sellerPayout = amount - sellerFee;

  return `
<b>🤝 MILES CAPITAL | CONFIRM DEAL</b>

<b>👤 Seller:</b> ${sellerName}
<b>📦 Title:</b> ${escapeHtml(state.title)}
<b>📝 Description</b>
<blockquote>${escapeHtml(state.description)}</blockquote>

━━━━━━━━━━━━━━
<b>💰 ESCROW PAYMENT BREAKDOWN</b>

<b>Original Deal Amount:</b> ${formatUsd(amount)}
<b>Buyer Fee (2.5%):</b> ${formatUsd(buyerFee)}

<b>🔒 Total Amount to Lock:</b> <b>${formatUsd(totalLocked)}</b>

━━━━━━━━━━━━━━
<b>SELLER PAYMENT BREAKDOWN</b>

<b>Original Deal Amount:</b> ${formatUsd(amount)}
<b>Seller Fee (2.5%):</b> ${formatUsd(sellerFee)}

<b>💵 Seller Receives:</b> <b>${formatUsd(sellerPayout)}</b>

Do you want to create this deal?

`;
}

export function pendingEscrowsContent(escrows, currentUserId) {
  if (!escrows.length) {
    return `
<b>📥 Pending Requests</b>

You have no pending deal requests.
`;
  }

  let text = `<b>📥 Pending Requests (${escrows.length})</b>\n\n`;

  escrows.forEach((escrow) => {
    const isBuyer = escrow.buyerId === currentUserId;

    const otherParty = isBuyer ? escrow.sellerUsername : escrow.buyerUsername;

    text += `
━━━━━━━━━━━━━━
📦 <b>${escapeHtml(escrow.title)}</b>
<code>${escapeHtml(escrow.escrowNumber)}</code>

${isBuyer ? "🛍 <b>Seller:</b>" : "👤 <b>Buyer:</b>"} ${otherParty ? `@${escapeHtml(otherParty)}` : "Not set"}
💰 <b>Amount:</b> ${formatUsd(escrow.amount)}
📌 <b>Status:</b> ${escrowStatusLabel(escrow.status)}
`;
  });

  return text;
}

export function escrowDetailsContent(escrow) {
  const amount = Number(escrow.amount);
  const buyerFee = Number(escrow.buyerFee ?? 0);
  const sellerFee = Number(escrow.sellerFee ?? 0);

  const totalLocked = amount + buyerFee;
  const sellerPayout = amount - sellerFee;

  return `
<b>🤝 MILES CAPITAL | DEAL DETAILS</b>
━━━━━━━━━━━━━━━━━━
<b>Deal:</b> <code>${escapeHtml(escrow.escrowNumber)}</code>
<b>Status:</b> ${escrowStatusLabel(escrow.status)}

<b>Buyer:</b> ${escrow.buyerUsername ? `@${escapeHtml(escrow.buyerUsername)}` : "Not set"}
<b>Seller:</b> ${escrow.sellerUsername ? `@${escapeHtml(escrow.sellerUsername)}` : "Not set"}

<b>📦 Title:</b> ${escapeHtml(escrow.title)}

<b>💰 PAYMENT BREAKDOWN</b>

Original Deal Amount: ${formatUsd(amount)}
Buyer Fee (2.5%): ${formatUsd(buyerFee)}
<b>Buyer Total Contribution: ${formatUsd(totalLocked)}</b>

Seller Fee (2.5%): ${formatUsd(sellerFee)}
<b>Seller Net Payout: ${formatUsd(sellerPayout)}</b>

<b>Description:</b>
<blockquote>${escapeHtml(escrow.description)}</blockquote>

<b>Created:</b> ${new Date(escrow.createdAt).toLocaleString("en-US")}
`;
}

export function escrowListContent(title, escrows, page, total, limit) {
  if (!escrows.length) {
    return `<b>${escapeHtml(title)}</b>

No deals found.`;
  }

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  let text = `<b>${escapeHtml(title)}</b>

Showing ${start}-${end} of ${total}

`;

  for (const escrow of escrows) {
    text += `━━━━━━━━━━━━━━
<code>${escapeHtml(escrow.escrowNumber)}</code>
📦 ${escapeHtml(escrow.title)}
💰 ${formatUsd(escrow.amount)}
${escrowStatusLabel(escrow.status)}

`;
  }

  return text;
}

export function escrowHistoryContent(summary) {
  return `
<b>📜 MILES CAPITAL | DEAL HISTORY</b>
━━━━━━━━━━━━━━
📥 Pending: <b>${summary.pending}</b>
💰 Cancelled: <b>${summary.cancelled}</b>
🔒 Active: <b>${summary.active}</b>
✅ Completed: <b>${summary.completed}</b>
❌ Rejected: <b>${summary.rejected}</b>
⚖️ Disputed: <b>${summary.disputed}</b>
━━━━━━━━━━━━━━
Select a category below.
`;
}
