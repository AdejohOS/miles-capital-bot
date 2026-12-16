import { Markup } from "telegraf";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";

export function shopMainKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🔎 Browse Products", "SHOP_CATEGORIES")],
    [Markup.button.callback("📦 My Orders", "MY_ORDERS")],
    [Markup.button.callback("🏠 Main Menu", "MAIN_MENU")],
  ]);
}

export function shopCategoriesKeyboard(categories) {
  return Markup.inlineKeyboard([
    ...categories.map((category) => [
      Markup.button.callback(category.name, `SHOP_CATEGORY:${category.id}`),
    ]),
    [Markup.button.callback("🛍 Shop Menu", "SHOP")],
  ]);
}

export function shopListKeyboard(page, totalPages, products, categoryId) {
  const buttons = [];

  for (const product of products) {
    buttons.push([
      Markup.button.callback(
        `${product.title} • $${formatMoney(fromMinorUnits(product.price))}`,
        `SHOP_PRODUCT:${product.id}`,
      ),
    ]);
  }

  const nav = [];

  if (page > 1) {
    nav.push(
      Markup.button.callback(
        "⬅ Previous",
        `SHOP_PRODUCTS:${categoryId}:${page - 1}`,
      ),
    );
  }

  if (page < totalPages) {
    nav.push(
      Markup.button.callback(
        "Next ➡",
        `SHOP_PRODUCTS:${categoryId}:${page + 1}`,
      ),
    );
  }

  if (nav.length) {
    buttons.push(nav);
  }

  buttons.push([
    Markup.button.callback("⬅️ Back to Categories", "SHOP_CATEGORIES"),
  ]);

  buttons.push([Markup.button.callback("🏠 Main Menu", "MAIN_MENU")]);

  return Markup.inlineKeyboard(buttons);
}

export function shopProductKeyboard(product) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🛒 Buy Now", `BUY_PRODUCT:${product.id}`)],
    [Markup.button.callback("⬅️ Back to Shop", "SHOP_CATEGORIES")],
  ]);
}
