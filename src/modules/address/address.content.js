import { escapeHtml } from "../../utils/telegram.js";

const NETWORK_NAMES = {
  BTC: "Bitcoin (BTC)",
  TRC20: "Tether (USDT - TRC20)",
};

export function addressPoolContent() {
  return `
<b>MILES CAPITAL</b>
<b>Deposit Address Manager</b>
Manage your cryptocurrency deposit address inventory.
`;
}

export function networkContent(network) {
  const name = NETWORK_NAMES[network] || network;

  return `
<b>${escapeHtml(name)}</b>

<b>Address Management</b>
Manage your ${escapeHtml(name)} deposit addresses.
`;
}

export function addressListContent(network, addresses, page, totalPages) {
  const name = NETWORK_NAMES[network] || network;
  let text = `
<b>${escapeHtml(name)} Inventory</b>
`;
  if (!addresses.length) {
    text += `
No addresses have been added yet.
Use the Add Deposit Addresses option to import your first addresses.
`;
  } else {
    addresses.forEach((address, index) => {
      const number = (page - 1) * 10 + index + 1;
      const status =
        address.status === "inactive"
          ? "⚫ Inactive"
          : address.assignedUserId
            ? "🔒 Assigned"
            : "🟢 Available";
      text += `
<b>${number}. Deposit Address</b>
<code>${escapeHtml(address.address)}</code>
Status: ${status}
`;
    });
  }
  text += `
Page ${page} of ${totalPages}`;
  return text;
}

export function addressStatisticsContent(network, stats) {
  const name = NETWORK_NAMES[network] || network;

  return `
<b>${escapeHtml(name)} Statistics</b>
━━━━━━━━━━━━━━━━━━
📦 <b>Total Addresses:</b> ${stats.total}
🟢 <b>Available:</b> ${stats.available}
🔒 <b>Assigned:</b> ${stats.assigned}
⚫ <b>Inactive:</b> ${stats.inactive}
`;
}
