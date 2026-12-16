import { escapeHtml } from "../../utils/telegram.js";

export function supportContent(userId, supportUsername) {
  const username = supportUsername.replace(/^@/, "");
  const supportLink = `https://t.me/${username}`;

  return `🆘 <b>Miles Capital Support</b>
━━━━━━━━━━━━━━━━━━
Need help with your account or a transaction?
Our support team is here to help.

👨‍💻 <b>Support Agent</b>
<a href="${escapeHtml(supportLink)}">${escapeHtml(`@${username}`)}</a>

<b>Your User ID</b>
<code>${escapeHtml(userId)}</code>
`;
}
