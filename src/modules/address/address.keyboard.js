import { Markup } from "telegraf";

export function addressPoolKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("₿  Manage Bitcoin", "ADDRESS_POOL_BTC")],
    [Markup.button.callback("₮  Manage USDT (TRC20)", "ADDRESS_POOL_TRC20")],
    [Markup.button.callback("← Back to Admin Dashboard", "ADMIN_PANEL")],
  ]);
}

export function networkAddressKeyboard(network) {
  const networkName = network === "BTC" ? "Bitcoin" : "USDT TRC20";

  return Markup.inlineKeyboard([
    [Markup.button.callback("＋ Add Deposit Addresses", `IMPORT_${network}`)],
    [Markup.button.callback("View Address Inventory", `VIEW_${network}`)],
    [Markup.button.callback("Address Statistics", `STATS_${network}`)],
    [Markup.button.callback("← Back to Address Manager", "ADDRESS_POOL")],
  ]);
}

export function addressListKeyboard(network, page, totalPages) {
  const rows = [];

  const navigation = [];

  if (page > 1) {
    navigation.push(
      Markup.button.callback("← Previous", `VIEW_${network}:${page - 1}`),
    );
  }

  if (page < totalPages) {
    navigation.push(
      Markup.button.callback("Next →", `VIEW_${network}:${page + 1}`),
    );
  }

  if (navigation.length) {
    rows.push(navigation);
  }

  rows.push([
    Markup.button.callback("← Back to Network", `ADDRESS_POOL_${network}`),
  ]);

  return Markup.inlineKeyboard(rows);
}

export function addressImportCompleteKeyboard(network) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("📋 View Address Inventory", `VIEW_${network}`)],
    [Markup.button.callback("＋ Import More Addresses", `IMPORT_${network}`)],
    [Markup.button.callback("← Back to Address Manager", "ADDRESS_POOL")],
  ]);
}
