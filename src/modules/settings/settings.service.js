import { AdminSettingsRepository } from "./settings.repository.js";

const DEFAULT_MINIMUM_DEPOSIT = 10;
const DEFAULT_MINIMUM_WITHDRAWAL = 50;

const SETTINGS_KEYS = {
  MINIMUM_DEPOSIT: "minimum_deposit",
  MINIMUM_WITHDRAWAL: "minimum_withdrawal",
};
import { toMinorUnits, fromMinorUnits } from "../../utils/money.js";

export class AdminSettingsService {
  static async getSupportSettings() {
    return AdminSettingsRepository.getSupportSettings();
  }

  static async updateSupportUsername(username) {
    const normalized = username.trim().replace(/^@/, "");

    if (!/^[a-zA-Z0-9_]{5,32}$/.test(normalized)) {
      throw new Error("Enter a valid Telegram username, without spaces.");
    }

    const supportUsername = `@${normalized}`;
    const supportLink = `https://t.me/${normalized}`;

    await AdminSettingsRepository.set("support_username", supportUsername);
    await AdminSettingsRepository.set("support_link", supportLink);

    return {
      username: supportUsername,
      link: supportLink,
    };
  }

  static async getCommunityLink() {
    return AdminSettingsRepository.get("community_link");
  }

  static async updateCommunityLink(link) {
    const normalized = this.validateTelegramLink(link);

    await AdminSettingsRepository.set("community_link", normalized);

    return normalized;
  }

  static validateTelegramLink(link) {
    const normalized = link.trim();

    if (!/^https:\/\/t\.me\/[a-zA-Z0-9_+/-]+\/?$/.test(normalized)) {
      throw new Error(
        "Enter a valid Telegram link starting with https://t.me/",
      );
    }

    return normalized;
  }

  static validateAmount(amount) {
    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      throw new Error("Enter a valid amount greater than zero.");
    }

    return toMinorUnits(value);
  }
  static async getMinimumDeposit() {
    let value = await AdminSettingsRepository.get(
      SETTINGS_KEYS.MINIMUM_DEPOSIT,
    );

    if (value === null) {
      value = await AdminSettingsRepository.set(
        SETTINGS_KEYS.MINIMUM_DEPOSIT,
        toMinorUnits(DEFAULT_MINIMUM_DEPOSIT),
      );

      value = value.value;
    }

    return Number(value);
  }

  static async getMinimumWithdrawal() {
    let value = await AdminSettingsRepository.get(
      SETTINGS_KEYS.MINIMUM_WITHDRAWAL,
    );

    if (value === null) {
      value = await AdminSettingsRepository.set(
        SETTINGS_KEYS.MINIMUM_WITHDRAWAL,
        toMinorUnits(DEFAULT_MINIMUM_WITHDRAWAL),
      );

      value = value.value;
    }

    return Number(value);
  }
  static async getTransactionLimits() {
    const [minimumDeposit, minimumWithdrawal] = await Promise.all([
      this.getMinimumDeposit(),
      this.getMinimumWithdrawal(),
    ]);

    return {
      minimumDeposit: fromMinorUnits(minimumDeposit),
      minimumWithdrawal: fromMinorUnits(minimumWithdrawal),
    };
  }

  static async setMinimumDeposit(amount) {
    const value = this.validateAmount(amount);

    return AdminSettingsRepository.set(SETTINGS_KEYS.MINIMUM_DEPOSIT, value);
  }

  static async setMinimumWithdrawal(amount) {
    const value = this.validateAmount(amount);

    return AdminSettingsRepository.set(SETTINGS_KEYS.MINIMUM_WITHDRAWAL, value);
  }
}
