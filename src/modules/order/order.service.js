import { db } from "../../database/db.js";
import { ProductRepository } from "../shop/product.repository.js";
import { OrderRepository } from "./order.repository.js";
import { WalletService } from "../wallet/wallet.service.js";
import { UserRepository } from "../user/user.repository.js";

import {
  generateReference,
  REFERENCES,
  ORDER_STATUS,
} from "../../utils/references.js";

export class OrderService {
  static async create(productId, telegramId) {
    const buyer = await UserRepository.findByTelegramId(telegramId);

    if (!buyer) {
      throw new Error("Buyer not found.");
    }

    return db.transaction(async (tx) => {
      // Lock product row to prevent concurrent overselling
      const product = await ProductRepository.findByIdForUpdate(tx, productId);

      if (!product) {
        throw new Error("Product not found.");
      }

      if (product.stock <= 0) {
        throw new Error("Product is out of stock.");
      }

      const reference = generateReference(REFERENCES.ORDER);
      const amount = Number(product.price);

      if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new Error("Invalid product price.");
      }

      // Lock buyer funds
      await WalletService.lockOrderFunds(tx, {
        userId: buyer.id,
        amount,
        reference,
        notes: `Order ${product.title}`,
      });

      // Reduce stock inside the same transaction
      await ProductRepository.updateTx(tx, product.id, {
        stock: product.stock - 1,
      });

      // Create order
      return OrderRepository.create(tx, {
        orderNumber: reference,
        buyerId: buyer.id,
        productId: product.id,
        productTitle: product.title,
        amount: product.price,
        status: ORDER_STATUS.PENDING,
        lockedAt: new Date(),
      });
    });
  }

  static async getOrder(id) {
    return OrderRepository.findDetails(id);
  }

  static async adminList(status, page = 1) {
    const limit = 5;

    const orders = await OrderRepository.findByStatusPag(status, page, limit);
    const total = await OrderRepository.countByStatus(status);

    return {
      orders,
      total,
      page,
      limit,
    };
  }

  static async updateStatus(orderId, status) {
    return db.transaction(async (tx) => {
      const order = await OrderRepository.findByIdTx(tx, orderId);

      if (!order) {
        throw new Error("Order not found.");
      }

      if (
        status === ORDER_STATUS.COMPLETED ||
        status === ORDER_STATUS.REFUNDED
      ) {
        throw new Error("Use the dedicated completion or refund operation.");
      }

      const allowedTransitions = {
        [ORDER_STATUS.PENDING]: [
          ORDER_STATUS.PROCESSING,
          ORDER_STATUS.SHIPPED,
          ORDER_STATUS.DELIVERED,
        ],
        [ORDER_STATUS.PROCESSING]: [
          ORDER_STATUS.SHIPPED,
          ORDER_STATUS.DELIVERED,
        ],
        [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.DELIVERED],
      };

      if (!allowedTransitions[order.status]?.includes(status)) {
        throw new Error(
          `Cannot change order from ${order.status} to ${status}.`,
        );
      }

      const extra = {};

      switch (status) {
        case ORDER_STATUS.SHIPPED:
          extra.shippedAt = new Date();
          break;

        case ORDER_STATUS.DELIVERED:
          extra.deliveredAt = new Date();
          break;
      }

      return OrderRepository.updateStatus(tx, orderId, status, extra);
    });
  }

  static async complete(orderId, telegramId) {
    const buyer = await UserRepository.findByTelegramId(telegramId);

    if (!buyer) {
      throw new Error("Buyer not found.");
    }

    return db.transaction(async (tx) => {
      const order = await OrderRepository.findByIdTx(tx, orderId);

      if (!order || order.buyerId !== buyer.id) {
        throw new Error("Order not found.");
      }

      if (order.status !== ORDER_STATUS.DELIVERED) {
        throw new Error("Order is not ready for completion.");
      }

      await WalletService.releaseOrderFunds(tx, {
        userId: order.buyerId,
        amount: Number(order.amount),
        reference: order.orderNumber,
        notes: "Shop Order Completed",
      });

      return OrderRepository.updateStatus(
        tx,
        order.id,
        ORDER_STATUS.COMPLETED,
        {
          completedAt: new Date(),
        },
      );
    });
  }

  static async markAsDelivered(orderId) {
    return this.updateStatus(orderId, ORDER_STATUS.DELIVERED);
  }

  static async refund(orderId) {
    return db.transaction(async (tx) => {
      const order = await OrderRepository.findByIdTx(tx, orderId);

      if (!order) {
        throw new Error("Order not found.");
      }

      if (
        ![ORDER_STATUS.PENDING, ORDER_STATUS.SHIPPED].includes(order.status)
      ) {
        throw new Error("This order cannot be refunded in its current status.");
      }

      await WalletService.refundOrderFunds(tx, {
        userId: order.buyerId,
        amount: Number(order.amount),
        reference: order.orderNumber,
        notes: "Shop Order Refunded",
      });

      return OrderRepository.updateStatus(tx, order.id, ORDER_STATUS.REFUNDED, {
        refundedAt: new Date(),
      });
    });
  }
  static async buyerList(telegramId, category, page = 1) {
    const buyer = await UserRepository.findByTelegramId(telegramId);

    if (!buyer) {
      throw new Error("Buyer not found.");
    }

    const statuses = {
      awaiting: [ORDER_STATUS.DELIVERED],
      processing: [
        ORDER_STATUS.PENDING,
        ORDER_STATUS.PROCESSING,
        ORDER_STATUS.SHIPPED,
      ],
      completed: [ORDER_STATUS.COMPLETED],
    };

    const selectedStatuses = statuses[category];

    if (!selectedStatuses) {
      throw new Error("Invalid order category.");
    }

    const limit = 5;

    const orders = await OrderRepository.findByBuyerAndStatuses(
      buyer.id,
      selectedStatuses,
      page,
      limit,
    );

    const total = await OrderRepository.countByBuyerAndStatuses(
      buyer.id,
      selectedStatuses,
    );

    return {
      orders,
      total,
      page,
      limit,
    };
  }

  static async getBuyerOrder(orderId, telegramId) {
    const buyer = await UserRepository.findByTelegramId(telegramId);

    if (!buyer) {
      throw new Error("Buyer not found.");
    }

    const order = await OrderRepository.findById(orderId);

    if (!order || order.buyerId !== buyer.id) {
      throw new Error("Order not found.");
    }

    return order;
  }
}
