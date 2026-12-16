import { Markup } from "telegraf";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";

export function escrowKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("➕ Create Deal", "CREATE_ESCROW")],
    [
      Markup.button.callback(
        "🔎 Check User | Create Deal",
        "SEARCH_ESCROW_USER",
      ),
    ],
    [
      Markup.button.callback("📥 Pending Requests", "ESCROW_LIST:pending:1"),
      Markup.button.callback("📦 Active Deals", "ESCROW_ACTIVE:1"),
    ],
    [
      Markup.button.callback("⏳ Cancelled", "ESCROW_LIST:cancelled:1"),
      Markup.button.callback("✅ Completed", "ESCROW_LIST:completed:1"),
    ],
    [
      Markup.button.callback("❌ Rejected", "ESCROW_LIST:rejected:1"),
      Markup.button.callback("⚠️ Disputes", "ESCROW_LIST:disputed:1"),
    ],
    [Markup.button.callback("📜 Deal History", "ESCROW_HISTORY")],
    [Markup.button.callback("⬅️ Back to Main Menu", "MAIN_MENU")],
  ]);
}

export function escrowUserResultKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback(
        "🤝 Create Deal With This User",
        "SELECT_ESCROW_SELLER",
      ),
    ],
    [Markup.button.callback("❌ Cancel Search", "CANCEL_ESCROW_SEARCH")],
  ]);
}

export function escrowUserNotFoundKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🔄 Search Again", "SEARCH_ESCROW_USER")],
    [Markup.button.callback("🏠 Back to Main Menu", "MAIN_MENU")],
  ]);
}

export function confirmEscrowKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("✅ Create Deal", "CONFIRM_ESCROW")],
    [Markup.button.callback("❌ Cancel", "CANCEL_ESCROW")],
  ]);
}

export function sellerEscrowKeyboard(escrowId) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("✅ Accept", `ACCEPT_ESCROW:${escrowId}`)],
    [Markup.button.callback("❌ Reject", `REJECT_ESCROW:${escrowId}`)],
  ]);
}

export function escrowListKeyboard(status, page, totalPages, escrows) {
  const buttons = [];

  for (const escrow of escrows) {
    buttons.push([
      Markup.button.callback(
        `${escrow.escrowNumber} • $${formatMoney(fromMinorUnits(escrow.amount))}`,
        `VIEW_ESCROW:${escrow.id}`,
      ),
    ]);
  }

  const nav = [];

  if (page > 1) {
    nav.push(
      Markup.button.callback("⬅ Previous", `ESCROW_LIST:${status}:${page - 1}`),
    );
  }

  if (page < totalPages) {
    nav.push(
      Markup.button.callback("Next ➡", `ESCROW_LIST:${status}:${page + 1}`),
    );
  }

  if (nav.length) buttons.push(nav);

  buttons.push([Markup.button.callback("🏠 Deal Menu", "ESCROW_PANEL")]);

  return Markup.inlineKeyboard(buttons);
}

export function pendingEscrowsKeyboard(escrows) {
  return Markup.inlineKeyboard([
    ...escrows.map((escrow) => [
      Markup.button.callback(
        `${escrow.escrowNumber} • $${formatMoney(fromMinorUnits(escrow.amount))}`,
        `VIEW_ESCROW:${escrow.id}`,
      ),
    ]),
    [Markup.button.callback("⬅ Deal Menu", "ESCROW_PANEL")],
  ]);
}

export function escrowDetailsKeyboard(escrow, currentUserId) {
  const buttons = [];

  // Seller accepts or rejects.
  if (
    escrow.status === "pending" &&
    String(escrow.sellerTelegramId) === String(currentUserId)
  ) {
    buttons.push([
      Markup.button.callback("✅ Accept", `ACCEPT_ESCROW:${escrow.id}`),
      Markup.button.callback("❌ Reject", `REJECT_ESCROW:${escrow.id}`),
    ]);
  }

  // Buyer cancels before seller accepts.
  if (
    escrow.status === "pending" &&
    String(escrow.buyerTelegramId) === String(currentUserId)
  ) {
    buttons.push([
      Markup.button.callback(
        "❌ Cancel Deal",
        `CANCEL_PENDING_ESCROW:${escrow.id}`,
      ),
    ]);
  }

  // Seller marks the deal as delivered.
  if (
    escrow.status === "accepted" &&
    String(escrow.sellerTelegramId) === String(currentUserId)
  ) {
    buttons.push([
      Markup.button.callback(
        "📦 Mark Delivered",
        `DELIVER_ESCROW:${escrow.id}`,
      ),
    ]);
  }

  // Buyer releases payment or opens a dispute.
  if (
    ["accepted", "delivered"].includes(escrow.status) &&
    String(escrow.buyerTelegramId) === String(currentUserId)
  ) {
    if (escrow.status === "delivered") {
      buttons.push([
        Markup.button.callback(
          "✅ Release Payment",
          `RELEASE_ESCROW:${escrow.id}`,
        ),
      ]);
    }

    buttons.push([
      Markup.button.callback("⚖️ Open Dispute", `DISPUTE_ESCROW:${escrow.id}`),
    ]);
  }

  buttons.push([Markup.button.callback("⬅ Back", "ESCROW_PANEL")]);

  return Markup.inlineKeyboard(buttons);
}

export function viewEscrowKeyboard(escrowId) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("👁 View Deal", `VIEW_ESCROW:${escrowId}`)],
  ]);
}

export function escrowHistoryKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("📥 Pending", "ESCROW_LIST:pending:1")],
    [Markup.button.callback("💰 Cancelled", "ESCROW_LIST:cancelled:1")],
    [Markup.button.callback("🔒 Active", "ESCROW_ACTIVE:1")],
    [Markup.button.callback("✅ Completed", "ESCROW_LIST:completed:1")],
    [Markup.button.callback("❌ Rejected", "ESCROW_LIST:rejected:1")],
    [Markup.button.callback("⚖️ Disputed", "ESCROW_LIST:disputed:1")],
    [Markup.button.callback("⬅ Deal Menu", "ESCROW_PANEL")],
  ]);
}

// Retained for future reputation and rating functionality.
export function escrowRatingKeyboard(escrowId) {
  return Markup.inlineKeyboard([
    [1, 2, 3, 4, 5].map((rating) =>
      Markup.button.callback(
        "⭐".repeat(rating),
        `SUBMIT_ESCROW_RATING:${escrowId}:${rating}`,
      ),
    ),
  ]);
}

export function rateEscrowButton(escrowId, label = "⭐ Rate User") {
  return Markup.button.callback(label, `RATE_ESCROW:${escrowId}`);
}
