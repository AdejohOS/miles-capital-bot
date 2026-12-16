import { UserRepository } from "./user.repository.js";
import { WalletService } from "../wallet/wallet.service.js";

export class UserService {
  static async registerTelegramUser(telegramUser) {
    let user = await UserRepository.findByTelegramId(telegramUser.id);

    const profile = {
      username: telegramUser.username ?? null,
      firstName: telegramUser.first_name ?? null,
      lastName: telegramUser.last_name ?? null,
      languageCode: telegramUser.language_code ?? null,
    };

    if (!user) {
      user = await UserRepository.create({
        telegramId: telegramUser.id,
        ...profile,
        preferredLanguage: "en",
      });
    } else if (
      user.username !== profile.username ||
      user.firstName !== profile.firstName ||
      user.lastName !== profile.lastName ||
      user.languageCode !== profile.languageCode
    ) {
      user = await UserRepository.updateProfile(user.id, profile);
    }

    await WalletService.getOrCreateWallet(user.id);

    return user;
  }

  static async setPreferredLanguage(telegramId, language) {
    const supportedLanguages = ["en", "fr", "es", "de", "zh", "hi", "ru"];

    if (!supportedLanguages.includes(language)) {
      throw new Error("Unsupported language");
    }

    const user = await UserRepository.findByTelegramId(telegramId);

    if (!user) {
      throw new Error("User not found");
    }

    return UserRepository.updatePreferredLanguage(user.id, language);
  }
  static async banUser(userId) {
    return UserRepository.updateStatus(userId, "banned");
  }

  static async unBanUser(userId) {
    return UserRepository.updateStatus(userId, "active");
  }
}
