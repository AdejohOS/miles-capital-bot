import { Markup } from "telegraf";
import { isAdmin } from "../../config/admin.js";
import { AdminSettingsRepository } from "../../modules/settings/settings.repository.js";

export async function mainKeyboard(telegramId) {
  const communityLink = await AdminSettingsRepository.get("community_link");

  const keyboard = [
    [Markup.button.callback("👤 My Account", "PROFILE")],
    [
      Markup.button.callback("💰 Deposit", "DEPOSIT"),
      Markup.button.callback("💸 Withdraw", "WITHDRAW"),
    ],

    [Markup.button.callback("🤝 Escrow Services", "ESCROW_PANEL")],

    [Markup.button.callback("🛍️ Shop", "SHOP")],

    [
      ...(communityLink
        ? [Markup.button.url("🌍 Join Community", communityLink)]
        : []),
    ],

    [
      Markup.button.callback("📖 Rules", "RULES"),
      Markup.button.callback("❓ Help/FAQ", "FAQ"),
    ],
    [Markup.button.callback("📞 Support", "SUPPORT")],
  ];

  if (isAdmin(telegramId)) {
    keyboard.push([
      Markup.button.callback("⚙️ Admin Dashboard", "ADMIN_PANEL"),
    ]);
  }

  return Markup.inlineKeyboard(keyboard);
}
