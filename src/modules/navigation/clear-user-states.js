import { clearDepositState } from "../deposit/deposit.state.js";
import { clearWithdrawalState } from "../withdrawal/withdrawal.state.js";
import { clearEscrowState } from "../escrow/escrow.state.js";
import { clearDisputeState } from "../escrow/escrow.dispute.state.js";
import { clearDeliveryState } from "../order/order.state.js";
import { clearProductState } from "../shop/product.state.js";
import { clearAdminState } from "../admin/admin.state.js";
import { clearSettingsState } from "../settings/settings.state.js";
import { clearSupportInputState } from "../settings/settings.actions.js";

export function clearUserStates(telegramId) {
  clearDepositState(telegramId);
  clearWithdrawalState(telegramId);
  clearEscrowState(telegramId);
  clearDisputeState(telegramId);
  clearDeliveryState(telegramId);
  clearProductState(telegramId);
  clearAdminState(telegramId);
  clearSettingsState(telegramId);
  clearSupportInputState(telegramId);
}
