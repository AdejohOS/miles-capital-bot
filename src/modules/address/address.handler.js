import { AddressRepository } from "./address.repository.js";
import { getAdminState, clearAdminState } from "../admin/admin.state.js";
import { addressImportCompleteKeyboard } from "./address.keyboard.js";
import { isAdmin } from "../../config/admin.js";
import { logger } from "../../utils/logger.js";

const ADDRESS_VALIDATORS = {
  BTC: (address) =>
    /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(
      address,
    ),

  TRC20: (address) => /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address),
};

const NETWORK_NAMES = {
  BTC: "Bitcoin (BTC)",
  TRC20: "USDT (TRC20)",
};

export function registerAddressHandler(bot) {
  bot.on("text", async (ctx, next) => {
    if (ctx.chat?.type !== "private") {
      return next();
    }

    const adminId = ctx.from?.id;

    if (!adminId || !isAdmin(adminId)) {
      return next();
    }

    const state = getAdminState(adminId);

    if (!state || state.step !== "IMPORT_ADDRESSES") {
      return next();
    }

    const network = state.network;

    if (!ADDRESS_VALIDATORS[network]) {
      clearAdminState(adminId);
      return ctx.reply("Unsupported deposit network.");
    }

    const rawAddresses = ctx.message.text
      .split(/\r?\n/)
      .map((address) => address.trim())
      .filter(Boolean);

    if (!rawAddresses.length) {
      return ctx.reply(
        "No addresses were provided. Please paste your addresses, one per line.",
      );
    }

    const uniqueAddresses = new Set();
    const validAddresses = [];

    let invalidCount = 0;
    let duplicateInputCount = 0;

    for (const address of rawAddresses) {
      if (uniqueAddresses.has(address)) {
        duplicateInputCount++;
        continue;
      }

      uniqueAddresses.add(address);

      if (!ADDRESS_VALIDATORS[network](address)) {
        invalidCount++;
        continue;
      }

      validAddresses.push(address);
    }

    if (!validAddresses.length) {
      return ctx.reply(
        `No valid ${NETWORK_NAMES[network]} addresses were found.\n\n` +
          `Invalid: ${invalidCount}\n` +
          `Repeated in submission: ${duplicateInputCount}\n\n` +
          `Please try again.`,
      );
    }

    try {
      const imported = await AddressRepository.createMany(
        validAddresses.map((address) => ({
          network,
          address,
          status: "active",
        })),
      );

      const importedCount = imported.length;
      const existingCount = validAddresses.length - importedCount;
      const skippedCount = invalidCount + duplicateInputCount + existingCount;

      clearAdminState(adminId);

      return ctx.reply(
        `<b>Address Import Completed</b>\n\n` +
          `<b>Network:</b> ${NETWORK_NAMES[network]}\n\n` +
          `🟢 Successfully imported: <b>${importedCount}</b>\n` +
          `🔁 Already in database: <b>${existingCount}</b>\n` +
          `⚠️ Invalid addresses: <b>${invalidCount}</b>\n` +
          `📋 Repeated entries: <b>${duplicateInputCount}</b>\n\n` +
          `<b>Total submitted:</b> ${rawAddresses.length}\n` +
          `<b>Total skipped:</b> ${skippedCount}`,
        {
          parse_mode: "HTML",
          reply_markup: addressImportCompleteKeyboard(network).reply_markup,
        },
      );
    } catch (error) {
      logger.error(
        { error, adminId, network },
        "Miles Capital address import failed",
      );

      return ctx.reply(
        "We couldn't complete the address import. Your import session is still active. Please try again.",
      );
    }
  });
}
