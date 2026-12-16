import { formatMoney, fromMinorUnits } from "../../utils/money.js";

export function shopCategoriesContent(categories) {
  let text = "<b>🛍️ Miles Capital Marketplace</b>\n\n";
  text += "Choose a category to explore our products.";

  if (!categories.length) {
    return "<b>🛍️ Miles Capital Marketplace</b>\n\nNo categories available yet.";
  }

  return text;
}

export function shopListContent(products, page, totalPages) {
  let text = "<b>🛍️ Miles Capital Marketplace</b>\n\n";

  if (!products.length) {
    return text + "No products available in this category.";
  }

  // text += `Page ${page} of ${totalPages}\n\n`;

  // products.forEach((product, index) => {
  //   text +=
  //     `${(page - 1) * 5 + index + 1}. <b>${product.title}</b>\n` +
  //     `💰 Price: $${formatMoney(fromMinorUnits(product.price))}\n` +
  //     `📦 Stock: ${product.stock}\n\n`;
  // });

  return text;
}

export function shopProductContent(product) {
  return `<b>${product.title}</b>

💰 Price: $${formatMoney(fromMinorUnits(product.price))}
📦 Available: ${product.stock}
━━━━━━━━━━━━━━
${product.description}`;
}
