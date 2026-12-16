import { loggerMiddleware } from "./middlewares/logger.middleware.js";

import { registerStartCommand } from "../modules/user/start.command.js";

import { registerAdminActions } from "../modules/admin/admin.actions.js";
import { registerAdminHandler } from "../modules/admin/admin.handler.js";

import { registerAddressActions } from "../modules/address/address.actions.js";
import { registerAddressHandler } from "../modules/address/address.handler.js";

import { registerDepositActions } from "../modules/deposit/deposit.actions.js";
import { registerDepositHandler } from "../modules/deposit/deposit.handler.js";

import { registerProfileActions } from "../modules/profile/profile.actions.js";
import { registerNavigationActions } from "../modules/navigation/navigation.actions.js";

import { registerEscrowActions } from "../modules/escrow/escrow.actions.js";
import { registerEscrowHandler } from "../modules/escrow/escrow.handler.js";

import { registerProductActions } from "../modules/shop/product.actions.js";
import { registerProductHandler } from "../modules/shop/product.handler.js";

import { registerShopActions } from "../modules/shop/shop.actions.js";

import { registerOrderActions } from "../modules/order/order.actions.js";

import { registerWithdrawalActions } from "../modules/withdrawal/withdrawal.actions.js";
import { registerWithdrawalHandler } from "../modules/withdrawal/withdrawal.handler.js";
import { registerFAQActions } from "../modules/faq/faq.actions.js";
import { registerRulesActions } from "../modules/rules/rules.actions.js";
import { registerAdminLookupActions } from "../modules/lookup/lookup.actions.js";

import { registerUserActions } from "../modules/user/user.actions.js";
import { registerAdminSettingsActions } from "../modules/settings/settings.actions.js";
import { registerSettingsHandler } from "../modules/settings/settings.handler.js";
import { registerSupportActions } from "../modules/support/support.actions.js";

export async function registerRoutes(bot) {
  bot.use(loggerMiddleware);

  registerStartCommand(bot);

  registerNavigationActions(bot);

  registerAdminActions(bot);
  registerAdminHandler(bot);

  registerProfileActions(bot);
  registerAdminLookupActions(bot);

  registerAdminSettingsActions(bot);
  registerSettingsHandler(bot);

  registerSupportActions(bot);

  registerUserActions(bot);

  registerFAQActions(bot);
  registerRulesActions(bot);

  registerAddressActions(bot);
  registerAddressHandler(bot);

  registerDepositActions(bot);
  registerDepositHandler(bot);

  registerWithdrawalActions(bot);
  registerWithdrawalHandler(bot);

  registerEscrowActions(bot);
  registerEscrowHandler(bot);

  registerProductActions(bot);
  registerProductHandler(bot);

  registerShopActions(bot);

  registerOrderActions(bot);
}
