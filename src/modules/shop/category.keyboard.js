import { Markup } from "telegraf";

export function categoriesKeyboard(
  categories,
  callbackPrefix = "SELECT_CATEGORY",
) {
  return Markup.inlineKeyboard([
    ...categories.map((category) => [
      Markup.button.callback(category.name, `${callbackPrefix}:${category.id}`),
    ]),
    [Markup.button.callback("❌ Cancel", "CANCEL_PRODUCT")],
  ]);
}

export function deleteCategoriesKeyboard(categories) {
  return Markup.inlineKeyboard([
    ...categories.map((category) => [
      Markup.button.callback(
        `🗑️ ${category.name}`,
        `DELETE_CATEGORY:${category.id}`,
      ),
    ]),
    [Markup.button.callback("⬅️ Back", "ADMIN_PRODUCTS")],
  ]);
}
