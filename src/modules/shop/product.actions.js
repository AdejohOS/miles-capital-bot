import { Markup } from "telegraf";
import { formatMoney, fromMinorUnits } from "../../utils/money.js";

import {
  setProductState,
  getProductState,
  clearProductState,
} from "./product.state.js";

import { UserRepository } from "../user/user.repository.js";
import { ProductService } from "./product.service.js";
import { CategoryRepository } from "./category.repository.js";

import {
  categoriesKeyboard,
  deleteCategoriesKeyboard,
} from "./category.keyboard.js";

import {
  productDetailsContent,
  productListContent,
} from "./product.content.js";

import {
  productDetailsKeyboard,
  productListKeyboard,
  adminProductMenuKeyboard,
} from "./product.keyboard.js";

import { PRODUCT_STATUS } from "../../utils/references.js";
import { CategoryService } from "./category.service.js";

export function registerProductActions(bot) {
  // ADD CATEGORY
  bot.action("ADD_CATEGORY", async (ctx) => {
    await ctx.answerCbQuery();

    setProductState(ctx.from.id, { step: "CATEGORY_NAME" });

    await ctx.reply("📁 Enter the new category name:", {
      reply_markup: { force_reply: true },
    });
  });

  // EDIT CATEGORY
  bot.action("EDIT_CATEGORY", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const categories = await CategoryRepository.findAll();

      if (!categories.length) {
        return ctx.reply("No categories available to edit.");
      }

      setProductState(ctx.from.id, {
        step: "EDIT_CATEGORY_PICK",
      });

      await ctx.reply("✏️ Select a category to edit:", {
        reply_markup: categoriesKeyboard(categories, "EDIT_CATEGORY_PICK")
          .reply_markup,
      });
    } catch (error) {
      console.error(error);
      await ctx.reply("Unable to load categories.");
    }
  });

  // SELECT CATEGORY TO EDIT
  bot.action(/^EDIT_CATEGORY_PICK:([0-9a-f-]+)$/i, async (ctx) => {
    await ctx.answerCbQuery();

    const state = getProductState(ctx.from.id);

    if (!state || state.step !== "EDIT_CATEGORY_PICK") {
      return ctx.reply("This session has expired. Please start again.");
    }

    const category = await CategoryService.getCategory(ctx.match[1]);

    if (!category) {
      return ctx.reply("Category not found.");
    }

    setProductState(ctx.from.id, {
      step: "EDIT_CATEGORY_FIELD",
      categoryId: category.id,
      categoryName: category.name,
    });

    await ctx.reply(
      `Editing category: ${category.name}\n\nWhat would you like to change?`,
      {
        reply_markup: Markup.inlineKeyboard([
          [Markup.button.callback("✏️ Edit Name", "EDIT_CATEGORY_FIELD:name")],
          [
            Markup.button.callback(
              "📝 Edit Description",
              "EDIT_CATEGORY_FIELD:description",
            ),
          ],
          [Markup.button.callback("❌ Cancel", "CANCEL_PRODUCT")],
        ]).reply_markup,
      },
    );
  });

  // SELECT CATEGORY FIELD
  bot.action(/^EDIT_CATEGORY_FIELD:(name|description)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const state = getProductState(ctx.from.id);

    if (!state || state.step !== "EDIT_CATEGORY_FIELD") {
      return ctx.reply("This session has expired. Please start again.");
    }

    const field = ctx.match[1];

    setProductState(ctx.from.id, {
      ...state,
      step:
        field === "name" ? "EDIT_CATEGORY_NAME" : "EDIT_CATEGORY_DESCRIPTION",
    });

    await ctx.reply(
      field === "name"
        ? "✏️ Enter the new category name:"
        : "📝 Enter the new category description. Send - to clear it.",
      {
        reply_markup: { force_reply: true },
      },
    );
  });

  // SHOP MANAGER
  bot.action("ADMIN_PRODUCTS", async (ctx) => {
    await ctx.answerCbQuery();

    await ctx.editMessageText(
      `🛍️ <b>Miles Capital Marketplace Manager</b>

Choose an option.`,
      {
        parse_mode: "HTML",
        reply_markup: adminProductMenuKeyboard().reply_markup,
      },
    );
  });

  // ADMIN PRODUCT LIST
  bot.action(/^ADMIN_PRODUCT_LIST:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const page = Number(ctx.match[1]);

    const result = await ProductService.adminList(page);

    const totalPages = Math.max(1, Math.ceil(result.total / result.limit));

    await ctx.editMessageText(
      productListContent(result.products, page, totalPages, result.limit),
      {
        parse_mode: "HTML",
        reply_markup: productListKeyboard(page, totalPages, result.products)
          .reply_markup,
      },
    );
  });

  // START PRODUCT CREATION
  bot.action("ADD_PRODUCT", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const categoryList = await CategoryRepository.findAll();

      if (!categoryList.length) {
        return ctx.reply(
          "No categories exist yet. Create a category before adding products.",
        );
      }

      setProductState(ctx.from.id, {
        step: "SELECT_CATEGORY",
      });

      await ctx.reply("📁 Select a product category:", {
        reply_markup: categoriesKeyboard(categoryList, "SELECT_CATEGORY")
          .reply_markup,
      });
    } catch (error) {
      console.error(error);
      await ctx.reply("Unable to load categories. Please try again.");
    }
  });

  // SELECT PRODUCT CATEGORY
  bot.action(/^SELECT_CATEGORY:([0-9a-f-]+)$/i, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const state = getProductState(ctx.from.id);

      if (!state || state.step !== "SELECT_CATEGORY") {
        return ctx.reply(
          "This product creation session has expired. Please start again.",
        );
      }

      const category = await CategoryService.getCategory(ctx.match[1]);

      if (!category) {
        return ctx.reply("Category not found. Please start again.");
      }

      setProductState(ctx.from.id, {
        step: "TITLE",
        categoryId: category.id,
        categoryName: category.name,
      });

      await ctx.editMessageText(
        `✅ Selected category: <b>${category.name}</b>\n\nNow enter the product title.`,
        {
          parse_mode: "HTML",
        },
      );

      await ctx.reply("📦 Enter product title:", {
        reply_markup: { force_reply: true },
      });
    } catch (error) {
      console.error(error);
      await ctx.reply("Unable to select category. Please try again.");
    }
  });

  // EDIT PRODUCT CATEGORY
  bot.action(/^EDIT_PRODUCT_CATEGORY:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const productId = ctx.match[1];

    const product = await ProductService.getProduct(productId);

    if (!product) {
      return ctx.reply("Product not found.");
    }

    const categories = await CategoryRepository.findAll();

    if (!categories.length) {
      return ctx.reply("No categories available.");
    }

    setProductState(ctx.from.id, {
      step: "EDIT_PRODUCT_PICK_CATEGORY",
      productId: product.id,
    });

    await ctx.editMessageText(
      `📁 <b>Select a new category</b>\n\nProduct: ${product.title}`,
      {
        parse_mode: "HTML",
        reply_markup: categoriesKeyboard(
          categories,
          "EDIT_PRODUCT_CATEGORY_PICK",
        ).reply_markup,
      },
    );
  });

  // SAVE NEW PRODUCT CATEGORY
  bot.action(/^EDIT_PRODUCT_CATEGORY_PICK:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const state = getProductState(ctx.from.id);

    if (!state || state.step !== "EDIT_PRODUCT_PICK_CATEGORY") {
      return ctx.reply("This editing session has expired. Please try again.");
    }

    const category = await CategoryService.getCategory(ctx.match[1]);

    if (!category) {
      return ctx.reply("Category not found.");
    }

    try {
      await ProductService.update(state.productId, {
        categoryId: category.id,
      });

      clearProductState(ctx.from.id);

      const updatedProduct = await ProductService.getProduct(state.productId);

      if (!updatedProduct) {
        return ctx.editMessageText(
          "Product updated, but could not reload its details.",
        );
      }

      await ctx.editMessageText(productDetailsContent(updatedProduct), {
        parse_mode: "HTML",
        reply_markup: productDetailsKeyboard(updatedProduct).reply_markup,
      });
    } catch (error) {
      console.error("Failed to update product category:", error);

      await ctx.reply(
        "Failed to update the product category. Please try again.",
      );
    }
  });

  // CANCEL PRODUCT CREATION
  bot.action("CANCEL_PRODUCT", async (ctx) => {
    await ctx.answerCbQuery();

    clearProductState(ctx.from.id);

    await ctx.editMessageText("❌ Product operation cancelled.", {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "⬅️ Shop Manager",
              callback_data: "ADMIN_PRODUCTS",
            },
          ],
        ],
      },
    });
  });

  // SAVE PRODUCT
  bot.action("SAVE_PRODUCT", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const state = getProductState(ctx.from.id);

      if (
        !state ||
        state.step !== "CONFIRM" ||
        !state.categoryId ||
        !state.title ||
        !state.description ||
        state.price == null ||
        state.stock == null
      ) {
        return ctx.reply("Product details are incomplete. Please start again.");
      }

      const category = await CategoryRepository.findCategoryById(
        state.categoryId,
      );

      if (!category) {
        return ctx.reply(
          "The selected category is no longer valid. Please start again.",
        );
      }

      const admin = await UserRepository.findByTelegramId(ctx.from.id);

      if (!admin) {
        return ctx.reply("Admin account not found.");
      }

      const product = await ProductService.create({
        categoryId: state.categoryId,
        title: state.title,
        description: state.description,
        price: state.price,
        stock: state.stock,
        createdBy: admin.id,
      });

      clearProductState(ctx.from.id);

      await ctx.editMessageText(
        `✅ Product created successfully.

<b>${product.title}</b>
Category: ${state.categoryName}`,
        {
          parse_mode: "HTML",
          reply_markup: Markup.inlineKeyboard([
            [Markup.button.callback("➕ Add Another Product", "ADD_PRODUCT")],
            [
              Markup.button.callback(
                "📋 View Products",
                "ADMIN_PRODUCT_LIST:1",
              ),
            ],
            [Markup.button.callback("⬅️ Shop Manager", "ADMIN_PRODUCTS")],
          ]).reply_markup,
        },
      );
    } catch (error) {
      console.error(error);
      await ctx.reply("Unable to create product. Please try again.");
    }
  });

  // VIEW PRODUCT
  bot.action(/^VIEW_PRODUCT:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const product = await ProductService.getProduct(ctx.match[1]);

    if (!product) {
      return ctx.reply("Product not found.");
    }

    await ctx.editMessageText(productDetailsContent(product), {
      parse_mode: "HTML",
      reply_markup: productDetailsKeyboard(product).reply_markup,
    });
  });

  // EDIT PRODUCT FIELDS
  for (const [action, field, prompt] of [
    ["EDIT_PRODUCT_TITLE", "title", "✏️ Enter the new title."],
    [
      "EDIT_PRODUCT_DESCRIPTION",
      "description",
      "📝 Enter the new description.",
    ],
    ["EDIT_PRODUCT_PRICE", "price", "💰 Enter the new price."],
    ["EDIT_PRODUCT_STOCK", "stock", "📦 Enter the new stock quantity."],
  ]) {
    bot.action(new RegExp(`^${action}:(.+)$`), async (ctx) => {
      await ctx.answerCbQuery();

      setProductState(ctx.from.id, {
        step: "EDIT",
        field,
        productId: ctx.match[1],
      });

      await ctx.reply(prompt, {
        reply_markup: { force_reply: true },
      });
    });
  }

  // ACTIVATE / DEACTIVATE PRODUCTS
  for (const [action, status] of [
    ["ACTIVATE_PRODUCT", PRODUCT_STATUS.ACTIVE],
    ["DEACTIVATE_PRODUCT", PRODUCT_STATUS.INACTIVE],
  ]) {
    bot.action(new RegExp(`^${action}:(.+)$`), async (ctx) => {
      await ctx.answerCbQuery();

      try {
        const id = ctx.match[1];

        await ProductService.update(id, { status });

        const product = await ProductService.getProduct(id);

        if (!product) {
          return ctx.reply("Product not found.");
        }

        await ctx.editMessageText(productDetailsContent(product), {
          parse_mode: "HTML",
          reply_markup: productDetailsKeyboard(product).reply_markup,
        });
      } catch (error) {
        console.error(error);
        await ctx.reply("Unable to update product status.");
      }
    });
  }

  // CONFIRM PRODUCT DELETION
  bot.action(/^DELETE_PRODUCT:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    const product = await ProductService.getProduct(ctx.match[1]);

    if (!product) {
      return ctx.reply("Product not found.");
    }

    const hasOrders = await ProductService.hasOrders(product.id);

    if (hasOrders) {
      return ctx.editMessageText(
        `⚠️ <b>Product cannot be permanently deleted</b>\n\n` +
          `<b>${product.title}</b> has existing orders.\n\n` +
          "Deactivate it instead to preserve order history.",
        {
          parse_mode: "HTML",
          reply_markup: productDetailsKeyboard(product).reply_markup,
        },
      );
    }

    await ctx.editMessageText(
      `⚠️ <b>Confirm Product Deletion</b>\n\n` +
        `Product: <b>${product.title}</b>\n` +
        `Price: $${formatMoney(fromMinorUnits(product.price))}\n\n` +
        "This action cannot be undone. Do you want to continue?",
      {
        parse_mode: "HTML",
        reply_markup: Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "🗑️ Yes, Delete",
              `CONFIRM_DELETE_PRODUCT:${product.id}`,
            ),
            Markup.button.callback("❌ Cancel", `VIEW_PRODUCT:${product.id}`),
          ],
        ]).reply_markup,
      },
    );
  });

  // PERMANENTLY DELETE PRODUCT
  bot.action(/^CONFIRM_DELETE_PRODUCT:(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const result = await ProductService.deleteIfNoOrders(ctx.match[1]);

      if (!result.success && result.reason === "not_found") {
        return ctx.editMessageText("Product not found.");
      }

      if (!result.success && result.reason === "has_orders") {
        return ctx.editMessageText(
          "This product now has an order and cannot be deleted. Deactivate it instead.",
        );
      }

      await ctx.editMessageText("✅ Product deleted successfully.", {
        reply_markup: Markup.inlineKeyboard([
          [
            Markup.button.callback(
              "📋 Back to Products",
              "ADMIN_PRODUCT_LIST:1",
            ),
          ],
          [Markup.button.callback("⬅️ Shop Manager", "ADMIN_PRODUCTS")],
        ]).reply_markup,
      });
    } catch (error) {
      console.error("Product deletion failed:", error);

      await ctx.reply(
        "Could not delete this product. It may be referenced by another record.",
      );
    }
  });

  // SHOW CATEGORIES AVAILABLE FOR DELETION
  bot.action("DELETE_CATEGORY_MENU", async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const categories = await CategoryRepository.findAll();

      if (!categories.length) {
        return ctx.reply("There are no categories to delete.");
      }

      await ctx.reply("🗑️ Select a category to delete:", {
        reply_markup: deleteCategoriesKeyboard(categories).reply_markup,
      });
    } catch (error) {
      console.error("Failed to load categories for deletion:", error);
      await ctx.reply("Unable to load categories. Please try again.");
    }
  });

  // CONFIRM CATEGORY DELETION
  bot.action(/^DELETE_CATEGORY:([0-9a-f-]+)$/i, async (ctx) => {
    await ctx.answerCbQuery();

    try {
      const category = await CategoryService.getCategory(ctx.match[1]);

      if (!category) {
        return ctx.reply("Category not found.");
      }

      const result = await CategoryRepository.deleteCategoryIfEmpty(
        category.id,
      );

      if (!result.success && result.reason === "has_products") {
        return ctx.reply(
          `⚠️ "${category.name}" contains products.\n\nMove or delete its products before deleting this category.`,
        );
      }

      if (!result.success && result.reason === "not_found") {
        return ctx.reply("Category not found.");
      }

      await ctx.reply("✅ Category deleted successfully.");
    } catch (error) {
      console.error("Category deletion failed:", error);

      await ctx.reply(
        "Could not delete this category. It may still be referenced by another record.",
      );
    }
  });
}
