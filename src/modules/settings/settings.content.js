import { formatMoney } from "../../utils/money.js";

export function transactionLimitsContent(limits) {
  return `<b>MILES CAPITAL</b>

💵 <b>Transaction Limits</b>

Configure the minimum amounts users must deposit or withdraw.

💳 <b>Minimum Deposit:</b> $${formatMoney(limits.minimumDeposit)}

💸 <b>Minimum Withdrawal:</b> $${formatMoney(limits.minimumWithdrawal)}

Select a limit to update.`;
}

export function minimumDepositPrompt() {
  return `<b>Minimum Deposit</b>

Enter the new minimum deposit amount in USD.

Example: <code>10</code> for $10.`;
}

export function minimumWithdrawalPrompt() {
  return `<b>Minimum Withdrawal</b>

Enter the new minimum withdrawal amount in USD.

Example: <code>50</code> for $50.`;
}
