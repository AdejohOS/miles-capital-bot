import { formatMoney, fromMinorUnits } from "../../utils/money.js";
import { PRODUCT_STATUS } from "../../utils/references.js";

export function productConfirmationContent(state) {
  return `<b>📦 Confirm Product Details</b>

<b>📁 Category:</b> ${state.categoryName}
<b>🛍️ Title:</b> ${state.title}

<b>Description</b>
${state.description}
<b>💰 Price:</b> $${formatMoney(fromMinorUnits(state.price))}
<b>Stock:</b> ${state.stock}

Create this product?`;
}

export function productListContent(products, page, totalPages, limit = 5) {
  let text = `<b>📦 Miles Capital | Product Listing</b>\n\n`;

  if (!products.length) {
    return text + "No products found.";
  }

  text += `Page ${page} of ${totalPages}\n\n`;

  products.forEach((product, index) => {
    const productNumber = (page - 1) * limit + index + 1;

    const status =
      product.status === PRODUCT_STATUS.ACTIVE ? "🟢 Active" : "🔴 Inactive";

    text +=
      `${productNumber}. <b>${product.title}</b>\n` +
      `💰 Price: $${formatMoney(fromMinorUnits(product.price))}\n` +
      `📦 Stock: ${product.stock}\n` +
      `📌 Status: ${status}\n\n`;
  });

  return text;
}

export function productDetailsContent(product) {
  const status =
    product.status === PRODUCT_STATUS.ACTIVE ? "🟢 Active" : "🔴 Inactive";

  return `<b>📦 ${product.title}</b>
━━━━━━━━━━━━━━━━━━
📁 Category: ${product.categoryName}

💰 Price: $${formatMoney(fromMinorUnits(product.price))}
📦 Stock: ${product.stock}
📌 Status: ${status}

📄 <b>Description</b>
${product.description}

━━━━━━━━━━━━━━━━━━
🆔 Product ID: <code>${product.id}</code>`;
}
