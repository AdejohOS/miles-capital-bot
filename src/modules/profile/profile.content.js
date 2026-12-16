import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { escapeHtml } from "../../utils/telegram.js";

export function profileMessage({ user, wallet }) {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");

  const name = escapeHtml(fullName || "Not set");
  const username = user.username ? `@${escapeHtml(user.username)}` : "Not set";

  const available = `$${formatMoney(fromMinorUnits(wallet.availableBalance))}`;
  const locked = `$${formatMoney(fromMinorUnits(wallet.lockedBalance))}`;

  const totalCents =
    Number(wallet.availableBalance) + Number(wallet.lockedBalance);

  const total = `$${formatMoney(fromMinorUnits(totalCents))}`;

  const joined = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(new Date(user.createdAt));

  return [
    "👤 <b>MILES CAPITAL | MY PROFILE</b>",
    "",
    `👨 Name: ${name}`,
    `📱 Username: ${username}`,
    `📅 Joined: ${joined}`,
    "",

    `💵 Available Balance: <b>${available}</b>`,
    `🔒 Locked Balance: <b>${locked}</b>`,
    `💳 Total Balance: <b>${total}</b>`,
    "",
    "<i>Secure Transactions. Smarter Finance.</i>",
  ].join("\n");
}
