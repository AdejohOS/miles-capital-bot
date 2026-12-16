import { UserService } from "./user.service.js";
import { UserRepository } from "./user.repository.js";
import { logger } from "../../utils/logger.js";

export async function syncTelegramUser(ctx, next) {
  if (!ctx.from) {
    return next();
  }

  try {
    await UserService.registerTelegramUser(ctx.from);

    const user = await UserRepository.findByTelegramId(ctx.from.id);

    if (user?.status === "suspended") {
      return ctx.reply(
        `<b>⏸️ Account Suspended</b>

Your Miles Capital account has been temporarily suspended.

Please contact our support team for assistance.`,
        { parse_mode: "HTML" },
      );
    }

    if (user?.status === "banned") {
      return ctx.reply(
        `<b>🚫 Account Restricted</b>

Your access to Miles Capital has been restricted.

Please contact our support team if you believe this is an error.`,
        { parse_mode: "HTML" },
      );
    }

    return next();
  } catch (error) {
    logger.error(
      { error, telegramId: ctx.from.id },
      "User synchronization failed",
    );

    return ctx.reply(
      "We're unable to process your request right now. Please try again later.",
    );
  }
}
