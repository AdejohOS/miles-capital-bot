import { UserService } from "./user.service.js";
import { mainKeyboard } from "../../bot/keyboards/main.keyboard.js";
import { welcomeMessage } from "../../content/welcome.js";
import { clearUserStates } from "../navigation/clear-user-states.js";

export async function start(ctx) {
  clearUserStates(ctx.from.id);
  const user = await UserService.registerTelegramUser(ctx.from);

  await ctx.reply(welcomeMessage(ctx.from.first_name), {
    parse_mode: "HTML",
    ...(await mainKeyboard(ctx.from.id)),
  });
}

export async function menu(ctx) {
  clearUserStates(ctx.from.id);
  const user = await UserService.registerTelegramUser(ctx.from);

  await ctx.reply(welcomeMessage(ctx.from.first_name), {
    parse_mode: "HTML",
    ...(await mainKeyboard(ctx.from.id)),
  });
}
