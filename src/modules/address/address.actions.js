import {
  addressPoolKeyboard,
  networkAddressKeyboard,
  addressListKeyboard,
} from "./address.keyboard.js";

import {
  addressPoolContent,
  networkContent,
  addressStatisticsContent,
  addressListContent,
} from "./address.content.js";

import { setAdminState } from "../admin/admin.state.js";
import { AddressRepository } from "./address.repository.js";
import { isAdmin } from "../../config/admin.js";

const SUPPORTED_NETWORKS = ["BTC", "TRC20"];

function authorizeAdmin(ctx) {
  if (!isAdmin(ctx.from?.id)) {
    ctx.answerCbQuery("Access denied.", {
      show_alert: true,
    });
    return false;
  }

  return true;
}

export function registerAddressActions(bot) {
  // Open deposit address manager.
  bot.action("ADDRESS_POOL", async (ctx) => {
    if (!authorizeAdmin(ctx)) return;

    await ctx.answerCbQuery();

    await ctx.editMessageText(addressPoolContent(), {
      parse_mode: "HTML",
      reply_markup: addressPoolKeyboard().reply_markup,
    });
  });

  // Open a specific network.
  bot.action(/^ADDRESS_POOL_(BTC|TRC20)$/, async (ctx) => {
    if (!authorizeAdmin(ctx)) return;

    await ctx.answerCbQuery();

    const network = ctx.match[1];

    await ctx.editMessageText(networkContent(network), {
      parse_mode: "HTML",
      reply_markup: networkAddressKeyboard(network).reply_markup,
    });
  });

  // Start importing addresses.
  bot.action(/^IMPORT_(BTC|TRC20)$/, async (ctx) => {
    if (!authorizeAdmin(ctx)) return;

    await ctx.answerCbQuery();

    const network = ctx.match[1];

    setAdminState(ctx.from.id, {
      step: "IMPORT_ADDRESSES",
      network,
    });

    const networkName = network === "BTC" ? "Bitcoin (BTC)" : "USDT (TRC20)";

    await ctx.reply(
      `<b>Add ${networkName} Deposit Addresses</b>\n\n` +
        `Paste your addresses below, one address per line.\n\n` +
        `<b>Example:</b>\n` +
        `<code>address_one\naddress_two\naddress_three</code>\n\n` +
        `Duplicate addresses will be skipped.`,
      {
        parse_mode: "HTML",
        reply_markup: {
          force_reply: true,
        },
      },
    );
  });

  // View address inventory.
  bot.action(/^VIEW_(BTC|TRC20)(?::(\d+))?$/, async (ctx) => {
    if (!authorizeAdmin(ctx)) return;

    await ctx.answerCbQuery();

    const network = ctx.match[1];
    const page = Math.max(1, Number(ctx.match[2] ?? 1));
    const limit = 10;

    const total = await AddressRepository.countByNetwork(network);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(page, totalPages);

    const addresses = await AddressRepository.findByNetworkPag(
      network,
      currentPage,
      limit,
    );

    await ctx.editMessageText(
      addressListContent(network, addresses, currentPage, totalPages),
      {
        parse_mode: "HTML",
        reply_markup: addressListKeyboard(network, currentPage, totalPages)
          .reply_markup,
      },
    );
  });

  // View network statistics.
  bot.action(/^STATS_(BTC|TRC20)$/, async (ctx) => {
    if (!authorizeAdmin(ctx)) return;

    await ctx.answerCbQuery();

    const network = ctx.match[1];

    const stats = await AddressRepository.statistics(network);

    await ctx.editMessageText(addressStatisticsContent(network, stats), {
      parse_mode: "HTML",
      reply_markup: networkAddressKeyboard(network).reply_markup,
    });
  });
}
