import { Telegraf } from "telegraf";

import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { registerRoutes } from "./bot.routes.js";
import { syncTelegramUser } from "../modules/user/user.middleware.js";

export function createBot() {
  const bot = new Telegraf(env.BOT_TOKEN);

  // Synchronise Telegram user information
  bot.use(syncTelegramUser);

  // Global error handling
  bot.catch((error, ctx) => {
    logger.error(
      {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
        updateId: ctx.update?.update_id,
        userId: ctx.from?.id,
        updateType: Object.keys(ctx.update ?? {}).find(
          (key) => key !== "update_id",
        ),
      },
      "Miles Capital bot error",
    );
  });

  // Register bot routes
  registerRoutes(bot);

  return bot;
}
