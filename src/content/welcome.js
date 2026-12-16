import { escapeHtml } from "../utils/telegram.js";

export function welcomeMessage(firstName) {
  const name = escapeHtml(firstName || "there");

  return `
<b>Welcome to Miles Capital! 👋</b>

Hello, ${name}!

Your trusted platform for secure, fast, and seamless digital financial services.

Manage your finances with convenience and confidence.

<i>We're glad to have you with us.</i>
`;
}
