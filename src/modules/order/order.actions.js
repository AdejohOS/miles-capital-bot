import {
  adminOrdersKeyboard,
  buyerDeliveredKeyboard,
} from "./order.keyboard.js";
import { OrderService } from "./order.service.js";
import { orderListContent } from "./order.content.js";
import { orderListKeyboard, orderDetailsKeyboard } from "./order.keyboard.js";
import { UserRepository } from "../user/user.repository.js";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { Markup } from "telegraf";
import { orderDetailsContent } from "./order.content.js";

import { ORDER_STATUS } from "../../utils/references.js";
import {
  getDeliveryState,
  setDeliveryState,
  clearDeliveryState,
} from "./order.state.js";

export function registerOrderActions(bot) {
  bot.action(
    "ADMIN_ORDERS",

    async (ctx) => {
      await ctx.answerCbQuery();

      await ctx.editMessageText(
        `🛍️ <b>Orders Manager</b>
  
  Choose an option.`,

        {
          parse_mode: "HTML",

          reply_markup: adminOrdersKeyboard().reply_markup,
        },
      );
    },
  );

  bot.action(/^BUY_PRODUCT:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const order = await OrderService.create(ctx.match[1], ctx.from.id);
      const details = await OrderService.getOrder(order.id);

      const admins = await UserRepository.findAdmins();

      console.log("[ORDER] Created:", order.orderNumber);
      console.log(
        "[ORDER] Admins found:",
        admins.map((admin) => ({
          telegramId: admin.telegramId,
          username: admin.username,
        })),
      );

      let notifiedAdmins = 0;

      for (const admin of admins) {
        try {
          await ctx.telegram.sendMessage(
            admin.telegramId,
            `🛒 <b>New Shop Order</b>

<b>Order</b>
<code>${details.orderNumber}</code>

<b>Buyer</b> @${details.buyerUsername || "N/A"}

<b>Product</b> ${details.productTitle}

<b>💰 Amount</b> $${formatMoney(fromMinorUnits(details.amount))}

<b>Status</b>
🟡 Pending`,
            {
              parse_mode: "HTML",
              reply_markup: Markup.inlineKeyboard([
                [
                  Markup.button.callback(
                    "👁 View Order",
                    `VIEW_ORDER:${details.id}`,
                  ),
                ],
              ]).reply_markup,
            },
          );

          notifiedAdmins++;

          console.log(`[ORDER] Notification sent to ${admin.telegramId}`);
        } catch (error) {
          console.error(
            `[ORDER] Failed to notify ${admin.telegramId}:`,
            error.message,
          );
        }
      }

      await ctx.editMessageText(
        `✅ <b>Order Created</b>

Reference

<code>${order.orderNumber}</code>

Funds have been securely locked.

${
  notifiedAdmins > 0
    ? "The admin has been notified."
    : "Your order was created, but admin notification is pending."
}`,
        { parse_mode: "HTML" },
      );

      if (admins.length === 0) {
        console.error(
          "[ORDER] No admins returned by UserRepository.findAdmins().",
        );
      }
    } catch (error) {
      console.error("[ORDER] Purchase failed:", error);

      if (error.message?.includes("Insufficient balance")) {
        return ctx.reply("❌ Insufficient funds.");
      }

      if (error.message === "Product is out of stock.") {
        return ctx.reply("❌ Sorry, this product is currently out of stock.");
      }

      if (error.message === "Product not found.") {
        return ctx.reply("❌ Sorry, this product is no longer available.");
      }

      await ctx.reply(
        "We couldn't complete the purchase. Please contact support if funds were deducted.",
      );
    }
  });

  bot.action(
    /^ADMIN_ORDER_LIST:(.+):(\d+)$/,

    async (ctx) => {
      await ctx.answerCbQuery();

      const status = ctx.match[1];

      const page = Number(ctx.match[2]);

      const result = await OrderService.adminList(status, page);

      const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

      await ctx.editMessageText(
        orderListContent(
          status,

          result.orders,

          page,

          totalPages,
        ),

        {
          parse_mode: "HTML",

          reply_markup: orderListKeyboard(
            status,

            page,

            totalPages,

            result.orders,
          ).reply_markup,
        },
      );
    },
  );

  bot.action(/^PROCESS_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    await OrderService.updateStatus(ctx.match[1], ORDER_STATUS.PROCESSING);

    const order = await OrderService.getOrder(ctx.match[1]);

    await ctx.telegram.sendMessage(
      order.buyerTelegramId,
      `📦 Your order is now being processed.`,
      {
        parse_mode: "HTML",
      },
    );

    await ctx.editMessageText(orderDetailsContent(order), {
      parse_mode: "HTML",
      reply_markup: orderDetailsKeyboard(order).reply_markup,
    });
  });
  bot.action(/^VIEW_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const order = await OrderService.getOrder(ctx.match[1]);

      if (!order) {
        return ctx.reply("Order not found.");
      }

      await ctx.editMessageText(orderDetailsContent(order), {
        parse_mode: "HTML",
        reply_markup: orderDetailsKeyboard(order).reply_markup,
      });
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });
  bot.action(/^SHIP_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const id = ctx.match[1];

      await OrderService.updateStatus(id, ORDER_STATUS.SHIPPED);

      const order = await OrderService.getOrder(id);

      // Notify buyer
      await ctx.telegram.sendMessage(
        order.buyerTelegramId,
        `🚚 <b>Your order has been shipped.</b>

Reference

<code>${order.orderNumber}</code>

Your package is on its way!`,
        {
          parse_mode: "HTML",
        },
      );

      // Refresh admin screen
      await ctx.editMessageText(orderDetailsContent(order), {
        parse_mode: "HTML",
        reply_markup: orderDetailsKeyboard(order).reply_markup,
      });
    } catch (error) {
      console.error(error);
      await ctx.reply(error.message);
    }
  });

  bot.action(/^DELIVER_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const admins = await UserRepository.findAdmins();
      const isAdmin = admins.some(
        (admin) => String(admin.telegramId) === String(ctx.from.id),
      );

      if (!isAdmin) {
        return ctx.reply("You are not authorized to deliver orders.");
      }

      const id = ctx.match[1];
      const order = await OrderService.getOrder(id);

      if (!order) {
        return ctx.reply("Order not found.");
      }

      if (
        order.status !== ORDER_STATUS.PENDING &&
        order.status !== ORDER_STATUS.PROCESSING
      ) {
        return ctx.reply(
          `This order cannot be delivered because its status is ${order.status}.`,
        );
      }

      setDeliveryState(ctx.from.id, {
        step: "ENTER_DELIVERY_TEXT",
        orderId: order.id,
      });

      await ctx.reply(
        `📦 Deliver order to buyer\n\n` +
          `Order: ${order.orderNumber}\n` +
          `Product: ${order.productTitle}\n\n` +
          "Send the text or digital content you want to deliver. " +
          "You will be able to review it before sending.",
        {
          reply_markup: Markup.inlineKeyboard([
            [
              Markup.button.callback(
                "❌ Cancel",
                `CANCEL_TEXT_DELIVERY:${order.id}`,
              ),
            ],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error("Unable to start text delivery:", error);
      await ctx.reply("Unable to start delivery. Please try again.");
    }
  });

  bot.action(/^CONFIRM_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const order = await OrderService.complete(ctx.match[1], ctx.from.id);

      const details = await OrderService.getOrder(order.id);

      const admins = await UserRepository.findAdmins();

      for (const admin of admins) {
        await ctx.telegram.sendMessage(
          admin.telegramId,

          `✅ <b>Order Completed</b>

Reference
<code>${details.orderNumber}</code>

Buyer @${details.buyerUsername || "N/A"}

Funds have been released.`,

          {
            parse_mode: "HTML",
          },
        );
      }

      await ctx.editMessageText(
        `🎉 <b>Order Completed</b>

Reference
<code>${order.orderNumber}</code>

Your payment has been released.

Thank you for shopping with Miles Capital.`,

        {
          parse_mode: "HTML",
        },
      );
    } catch (error) {
      console.error(error);

      await ctx.reply(error.message);
    }
  });

  // Capture the delivery text entered by the admin.
  bot.on("text", async (ctx, next) => {
    const state = getDeliveryState(ctx.from.id);

    if (!state || state.step !== "ENTER_DELIVERY_TEXT") {
      return next();
    }

    const admins = await UserRepository.findAdmins();
    const isAdmin = admins.some(
      (admin) => String(admin.telegramId) === String(ctx.from.id),
    );

    if (!isAdmin) {
      clearDeliveryState(ctx.from.id);
      return ctx.reply("You are not authorized to deliver orders.");
    }

    const deliveryText = ctx.message.text.trim();

    if (!deliveryText) {
      return ctx.reply("Please enter the delivery text.");
    }

    if (deliveryText.length > 4000) {
      return ctx.reply(
        "The delivery text is too long. Please keep it under 4,000 characters.",
      );
    }

    const order = await OrderService.getOrder(state.orderId);

    if (!order) {
      clearDeliveryState(ctx.from.id);
      return ctx.reply("Order not found. Please start again.");
    }

    if (
      order.status !== ORDER_STATUS.PENDING &&
      order.status !== ORDER_STATUS.PROCESSING
    ) {
      clearDeliveryState(ctx.from.id);
      return ctx.reply(
        `This order can no longer be delivered. Current status: ${order.status}.`,
      );
    }

    setDeliveryState(ctx.from.id, {
      ...state,
      step: "CONFIRM_DELIVERY",
      deliveryText,
    });

    return ctx.reply(
      `📝 Delivery Preview\n\n` +
        `Order: ${order.orderNumber}\n` +
        `Buyer: @${order.buyerUsername || "N/A"}\n\n` +
        `--- Delivery content ---\n\n${deliveryText}\n\n` +
        `--- End of content ---\n\n` +
        "Send this content to the buyer?",
      {
        reply_markup: Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "✅ Confirm & Deliver",
              `CONFIRM_TEXT_DELIVERY:${order.id}`,
            ),
          ],
          [
            Markup.button.callback(
              "❌ Cancel",
              `CANCEL_TEXT_DELIVERY:${order.id}`,
            ),
          ],
        ]).reply_markup,
      },
    );
  });

  // Cancel a pending delivery.
  bot.action(/^CANCEL_TEXT_DELIVERY:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const state = getDeliveryState(ctx.from.id);

    if (state?.orderId === ctx.match[1]) {
      clearDeliveryState(ctx.from.id);
    }

    await ctx.reply("❌ Delivery cancelled. The order has not been changed.");
  });

  // Send the confirmed delivery to the buyer.
  bot.action(/^CONFIRM_TEXT_DELIVERY:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const admins = await UserRepository.findAdmins();
    const isAdmin = admins.some(
      (admin) => String(admin.telegramId) === String(ctx.from.id),
    );

    if (!isAdmin) {
      return ctx.reply("You are not authorized to deliver orders.");
    }

    const state = getDeliveryState(ctx.from.id);
    const orderId = ctx.match[1];

    if (
      !state ||
      state.step !== "CONFIRM_DELIVERY" ||
      state.orderId !== orderId ||
      !state.deliveryText
    ) {
      return ctx.reply(
        "This delivery session has expired. Please start the delivery again.",
      );
    }

    try {
      const order = await OrderService.getOrder(orderId);

      if (!order) {
        clearDeliveryState(ctx.from.id);
        return ctx.reply("Order not found.");
      }

      if (
        order.status !== ORDER_STATUS.PENDING &&
        order.status !== ORDER_STATUS.PROCESSING
      ) {
        clearDeliveryState(ctx.from.id);
        return ctx.reply(
          `This order can no longer be delivered. Current status: ${order.status}.`,
        );
      }

      // Send as plain text so the delivery content needs no HTML escaping.
      await ctx.telegram.sendMessage(
        order.buyerTelegramId,
        `📦 Your digital order has been delivered.\n\n` +
          `Reference: ${order.orderNumber}\n\n` +
          `Delivery content:\n\n${state.deliveryText}\n\n` +
          "Please confirm receipt when you have received your order.",
        {
          reply_markup: buyerDeliveredKeyboard(order.id).reply_markup,
        },
      );

      // Update status only after Telegram accepts the message.
      await OrderService.updateStatus(order.id, ORDER_STATUS.DELIVERED);

      clearDeliveryState(ctx.from.id);

      const updatedOrder = await OrderService.getOrder(order.id);

      await ctx.reply(
        `✅ Delivery sent successfully.\n\n` +
          `Order: ${order.orderNumber}\n` +
          "Status: DELIVERED\n\n" +
          "Escrow funds remain locked until the order is completed.",
      );

      await ctx.telegram.sendMessage(
        ctx.from.id,
        orderDetailsContent(updatedOrder),
        {
          parse_mode: "HTML",
          reply_markup: orderDetailsKeyboard(updatedOrder).reply_markup,
        },
      );
    } catch (error) {
      console.error("Text delivery failed:", error);

      await ctx.reply(
        "⚠️ Delivery could not be completed. Check the order status before trying again.",
      );
    }
  });

  bot.action(/^MARK_ORDER_DELIVERED:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const admins = await UserRepository.findAdmins();
      const isAdmin = admins.some(
        (admin) => String(admin.telegramId) === String(ctx.from.id),
      );

      if (!isAdmin) {
        return ctx.reply("You are not authorized to update orders.");
      }

      const id = ctx.match[1];
      const currentOrder = await OrderService.getOrder(id);

      if (!currentOrder) {
        return ctx.reply("Order not found.");
      }

      if (currentOrder.status !== ORDER_STATUS.SHIPPED) {
        return ctx.reply("Only shipped orders can be marked delivered.");
      }

      await OrderService.updateStatus(id, ORDER_STATUS.DELIVERED);

      const order = await OrderService.getOrder(id);

      await ctx.telegram.sendMessage(
        order.buyerTelegramId,
        `📦 Your order has been marked as delivered.\n\n` +
          `Reference: ${order.orderNumber}\n\n` +
          "Please confirm receipt.",
        {
          reply_markup: buyerDeliveredKeyboard(order.id).reply_markup,
        },
      );

      await ctx.editMessageText(orderDetailsContent(order), {
        parse_mode: "HTML",
        reply_markup: orderDetailsKeyboard(order).reply_markup,
      });
    } catch (error) {
      console.error("Failed to mark physical order delivered:", error);
      await ctx.reply("Unable to update the order. Please try again.");
    }
  });

  bot.action(/^REFUND_ORDER:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const admins = await UserRepository.findAdmins();

      const isAdmin = admins.some(
        (admin) => String(admin.telegramId) === String(ctx.from.id),
      );

      if (!isAdmin) {
        return ctx.reply("⛔ You are not authorized to refund orders.");
      }

      const order = await OrderService.getOrder(ctx.match[1]);

      if (!order) {
        return ctx.reply("Order not found.");
      }

      if (
        ![ORDER_STATUS.PENDING, ORDER_STATUS.PROCESSING].includes(order.status)
      ) {
        return ctx.reply(
          "This order cannot be refunded in its current status.",
        );
      }

      await ctx.editMessageText(
        `⚠️ <b>Confirm Buyer Refund</b>

<b>Order:</b> <code>${order.orderNumber}</code>
<b>Product:</b> ${order.productTitle}
<b>Amount:</b> ${formatMoney(fromMinorUnits(order.amount))}

The amount will be returned to the buyer's available wallet balance.

Are you sure you want to continue?`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [
              Markup.button.callback(
                "✅ Confirm Refund",
                `CONFIRM_REFUND:${order.id}`,
              ),
            ],
            [Markup.button.callback("❌ Cancel", `VIEW_ORDER:${order.id}`)],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error("[REFUND_ORDER] Error:", error);
      await ctx.reply("Unable to start the refund process.");
    }
  });

  bot.action(/^CONFIRM_REFUND:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const admins = await UserRepository.findAdmins();

      const isAdmin = admins.some(
        (admin) => String(admin.telegramId) === String(ctx.from.id),
      );

      if (!isAdmin) {
        return ctx.reply("⛔ You are not authorized to refund orders.");
      }

      const orderId = ctx.match[1];

      // Read details for the buyer notification.
      const order = await OrderService.getOrder(orderId);

      if (!order) {
        return ctx.reply("Order not found.");
      }

      // This service rechecks status inside a locked transaction.
      await OrderService.refund(orderId);

      // Notify the buyer independently so notification failure
      // cannot undo or misreport a completed refund.
      try {
        if (order.buyerTelegramId) {
          await ctx.telegram.sendMessage(
            order.buyerTelegramId,
            `💸 Order Refund Processed

Order: ${order.orderNumber}
Product: ${order.productTitle}

The order has been cancelled and the funds have been returned to your available wallet balance.`,
          );
        }
      } catch (notificationError) {
        console.error(
          "[REFUND] Buyer notification failed:",
          notificationError.message,
        );
      }

      const updatedOrder = await OrderService.getOrder(orderId);

      await ctx.editMessageText(orderDetailsContent(updatedOrder), {
        parse_mode: "HTML",
        reply_markup: orderDetailsKeyboard(updatedOrder).reply_markup,
      });
    } catch (error) {
      console.error("[CONFIRM_REFUND] Error:", error);

      await ctx.reply(error.message || "Unable to process the refund.");
    }
  });
}
