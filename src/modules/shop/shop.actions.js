import { ProductService } from "./product.service.js";
import { CategoryRepository } from "./category.repository.js";

import {
  shopCategoriesContent,
  shopListContent,
  shopProductContent,
} from "./shop.content.js";

import {
  shopCategoriesKeyboard,
  shopListKeyboard,
  shopProductKeyboard,
  shopMainKeyboard,
} from "./shop.keyboard.js";

import { OrderService } from "../order/order.service.js";
import {
  buyerOrdersCategoriesKeyboard,
  buyerOrderListKeyboard,
  buyerOrderDetailsKeyboard,
} from "../order/order.keyboard.js";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";

export function registerShopActions(bot) {
  bot.action("SHOP", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(
      "🛍 <b>Welcome to Miles Capital Marketplace</b>\n\nDiscover products, explore our collections, and manage your purchases.",
      {
        parse_mode: "HTML",
        ...shopMainKeyboard(),
      },
    );
  });

  // 1. Open shop: show categories.
  bot.action("SHOP_CATEGORIES", async (ctx) => {
    await ctx.answerCbQuery();

    const categories = await CategoryRepository.findAll();

    await ctx.editMessageText(shopCategoriesContent(categories), {
      parse_mode: "HTML",
      reply_markup: shopCategoriesKeyboard(categories).reply_markup,
    });
  });

  // 2. Select a category: show its products.
  bot.action(/^SHOP_CATEGORY:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const category = await CategoryRepository.findCategoryById(ctx.match[1]);

    if (!category) {
      return ctx.reply("Category not found.");
    }

    const result = await ProductService.listByCategory(category.id);

    const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

    await ctx.editMessageText(shopListContent(result.products, 1, totalPages), {
      parse_mode: "HTML",
      reply_markup: shopListKeyboard(
        1,
        totalPages,
        result.products,
        category.id,
      ).reply_markup,
    });
  });

  // 3. Paginate products within the selected category.
  bot.action(/^SHOP_PRODUCTS:([^:]+):(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const categoryId = ctx.match[1];
    const page = Number(ctx.match[2]);

    const category = await CategoryRepository.findCategoryById(categoryId);

    if (!category) {
      return ctx.reply("Category not found.");
    }

    const result = await ProductService.listByCategory(categoryId, page);

    const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

    await ctx.editMessageText(
      shopListContent(result.products, page, totalPages),
      {
        parse_mode: "HTML",
        reply_markup: shopListKeyboard(
          page,
          totalPages,
          result.products,
          categoryId,
        ).reply_markup,
      },
    );
  });

  // 4. View product details.
  bot.action(/^SHOP_PRODUCT:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const product = await ProductService.getProduct(ctx.match[1]);

    if (!product || product.status !== "active") {
      return ctx.reply("This product is no longer available.");
    }

    await ctx.editMessageText(shopProductContent(product), {
      parse_mode: "HTML",
      reply_markup: shopProductKeyboard(product).reply_markup,
    });
  });

  // 5. View buyer orders.
  bot.action("MY_ORDERS", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(
      "📦 <b>My Orders</b>\n\nTrack your purchases, confirm delivered orders, and view your completed orders.",
      {
        parse_mode: "HTML",
        ...buyerOrdersCategoriesKeyboard(),
      },
    );
  });

  bot.action(
    /^BUYER_ORDER_LIST:(awaiting|processing|completed):(\d+)$/,
    async (ctx) => {
      await ctx.answerCbQuery();

      try {
        const category = ctx.match[1];
        const page = Number(ctx.match[2]);

        const result = await OrderService.buyerList(
          ctx.from.id,
          category,
          page,
        );

        const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

        const titles = {
          awaiting: "📨 Awaiting Confirmation",
          processing: "⚙️ Processing Orders",
          completed: "✅ Completed Orders",
        };

        if (!result.orders.length) {
          return ctx.editMessageText(
            `${titles[category]}\n\nYou have no orders in this category.`,
            {
              reply_markup: buyerOrdersCategoriesKeyboard().reply_markup,
            },
          );
        }

        const message = [
          `<b>${titles[category]}</b>`,
          "",
          ...result.orders.map(
            (order) =>
              `📦 <b>${order.productTitle}</b>\nReference: <code>${order.orderNumber}</code>\nAmount: $${formatMoney(fromMinorUnits(order.amount))}`,
          ),
          "",
          "Select an order below to view its details.",
        ].join("\n");

        await ctx.editMessageText(message, {
          parse_mode: "HTML",
          reply_markup: buyerOrderListKeyboard(
            category,
            page,
            totalPages,
            result.orders,
          ).reply_markup,
        });
      } catch (error) {
        console.error(error);
        await ctx.reply(error.message);
      }
    },
  );

  // 6. View buyer order details.
  bot.action(/^BUYER_VIEW_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const order = await OrderService.getBuyerOrder(ctx.match[1], ctx.from.id);

      const message = [
        "📦 <b>Order Details</b>",
        "",
        `Product: ${order.productTitle}`,
        `Reference: <code>${order.orderNumber}</code>`,
        `Amount: $${formatMoney(fromMinorUnits(order.amount))}`,
        `Status: ${order.status.toUpperCase()}`,
        `Date: ${new Date(order.createdAt).toLocaleString()}`,
      ].join("\n");

      await ctx.editMessageText(message, {
        parse_mode: "HTML",
        reply_markup: buyerOrderDetailsKeyboard(order).reply_markup,
      });
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });
}
