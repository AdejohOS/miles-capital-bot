import { UserService } from "../user/user.service.js";
import { WalletService } from "../wallet/wallet.service.js";

export class ProfileService {
  static async getProfile(telegramUser) {
    const user = await UserService.registerTelegramUser(telegramUser);
    const wallet = await WalletService.getOrCreateWallet(user.id);

    return {
      user,
      wallet,
    };
  }
}
