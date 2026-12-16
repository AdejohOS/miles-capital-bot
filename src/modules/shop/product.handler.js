import {
  getProductState,
  setProductState,
  clearProductState,
} from "./product.state.js";

import { ProductService } from "./product.service.js";
import { UserRepository } from "../user/user.repository.js";
import { sendProductConfirmation } from "./product.helper.js";
import { productDetailsContent } from "./product.content.js";
import { productDetailsKeyboard } from "./product.keyboard.js";
import { formatMoney, toMinorUnits } from "../../utils/money.js";
import { CategoryService } from "./category.service.js";

export function registerProductHandler(bot) {
  bot.on("text", async (ctx, next) => {
    const state = getProductState(ctx.from.id);

    if (!state) {
      return next();
    }

    // CREATE CATEGORY
    if (state.step === "CATEGORY_NAME") {
      const name = ctx.message.text.trim();

      if (!name || name.length > 100) {
        return ctx.reply(
          "❌ Enter a category name between 1 and 100 characters.",
        );
      }

      setProductState(ctx.from.id, {
        step: "CATEGORY_DESCRIPTION",
        categoryName: name,
      });

      return ctx.reply("📝 Enter a category description, or send - to skip.", {
        reply_markup: { force_reply: true },
      });
    }

    if (state.step === "CATEGORY_DESCRIPTION") {
      const description = ctx.message.text.trim();

      try {
        const category = await CategoryService.createCategory({
          name: state.categoryName,
          description: description === "-" ? null : description,
        });

        clearProductState(ctx.from.id);

        return ctx.reply(`✅ Category created: ${category.name}`, {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "📁 Add another category",
                  callback_data: "ADD_CATEGORY",
                },
              ],
              [{ text: "⬅️ Shop Manager", callback_data: "ADMIN_PRODUCTS" }],
            ],
          },
        });
      } catch (error) {
        console.error(error);
        return ctx.reply(
          "❌ Could not create the category. Check whether its name already exists.",
        );
      }
    }

    // CREATE SUBCATEGORY NAME
    if (state.step === "SUBCATEGORY_NAME") {
      const name = ctx.message.text.trim();

      if (!name || name.length > 100) {
        return ctx.reply(
          "❌ Enter a subcategory name between 1 and 100 characters.",
        );
      }

      setProductState(ctx.from.id, {
        ...state,
        step: "SUBCATEGORY_DESCRIPTION",
        subcategoryName: name,
      });

      return ctx.reply(
        "📝 Enter a subcategory description, or send - to skip.",
        { reply_markup: { force_reply: true } },
      );
    }

    if (state.step === "SUBCATEGORY_DESCRIPTION") {
      const description = ctx.message.text.trim();

      try {
        const subcategory = await CategoryService.createSubcategory({
          categoryId: state.categoryId,
          name: state.subcategoryName,
          description: description === "-" ? null : description,
        });

        clearProductState(ctx.from.id);

        return ctx.reply(`✅ Subcategory created: ${subcategory.name}`, {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "📂 Add another subcategory",
                  callback_data: "ADD_SUBCATEGORY",
                },
              ],
              [{ text: "⬅️ Shop Manager", callback_data: "ADMIN_PRODUCTS" }],
            ],
          },
        });
      } catch (error) {
        console.error(error);
        return ctx.reply(
          "❌ Could not create the subcategory. Check whether its name already exists under this category.",
        );
      }
    }

    // EDIT CATEGORY NAME OR DESCRIPTION
    if (
      state.step === "EDIT_CATEGORY_NAME" ||
      state.step === "EDIT_CATEGORY_DESCRIPTION"
    ) {
      const value = ctx.message.text.trim();
      const isName = state.step === "EDIT_CATEGORY_NAME";

      if (isName && (!value || value.length > 100)) {
        return ctx.reply("Enter a category name between 1 and 100 characters.");
      }

      try {
        const category = await CategoryService.updateCategory(
          state.categoryId,
          {
            [isName ? "name" : "description"]: isName
              ? value
              : value === "-"
                ? null
                : value,
          },
        );

        if (!category) {
          return ctx.reply("Category not found.");
        }

        clearProductState(ctx.from.id);

        return ctx.reply(
          `✅ Category ${isName ? "name" : "description"} updated successfully: ${category.name}`,
        );
      } catch (error) {
        console.error(error);

        return ctx.reply(
          isName
            ? "Could not update the category name. It may already exist."
            : "Could not update the category description.",
        );
      }
    }

    // EDIT SUBCATEGORY NAME OR DESCRIPTION
    if (
      state.step === "EDIT_SUBCATEGORY_NAME" ||
      state.step === "EDIT_SUBCATEGORY_DESCRIPTION"
    ) {
      const value = ctx.message.text.trim();
      const isName = state.step === "EDIT_SUBCATEGORY_NAME";

      if (isName && (!value || value.length > 100)) {
        return ctx.reply(
          "Enter a subcategory name between 1 and 100 characters.",
        );
      }

      try {
        const subcategory = await CategoryService.updateSubcategory(
          state.subcategoryId,
          {
            [isName ? "name" : "description"]: isName
              ? value
              : value === "-"
                ? null
                : value,
          },
        );

        if (!subcategory) {
          return ctx.reply("Subcategory not found.");
        }

        clearProductState(ctx.from.id);

        return ctx.reply(
          `✅ Subcategory ${isName ? "name" : "description"} updated successfully: ${subcategory.name}`,
        );
      } catch (error) {
        console.error(error);

        return ctx.reply(
          isName
            ? "Could not update the subcategory name. It may already exist under this category."
            : "Could not update the subcategory description.",
        );
      }
    }

    // TITLE
    if (state.step === "TITLE") {
      setProductState(ctx.from.id, {
        ...state,
        step: "DESCRIPTION",
        title: ctx.message.text.trim(),
      });

      return ctx.reply("📝 Enter product description.", {
        reply_markup: {
          force_reply: true,
        },
      });
    }

    // DESCRIPTION
    if (state.step === "DESCRIPTION") {
      setProductState(ctx.from.id, {
        ...state,
        description: ctx.message.text.trim(),
        step: "PRICE",
      });

      return ctx.reply("💰 Enter product price.", {
        reply_markup: {
          force_reply: true,
        },
      });
    }

    // PRICE
    if (state.step === "PRICE") {
      const rawPrice = ctx.message.text;

      if (!/^\d+(\.\d{1,2})?$/.test(rawPrice)) {
        return ctx.reply(
          "❌ Please enter a valid amount, such as 20 or 20.50.",
        );
      }
      let price;
      try {
        price = toMinorUnits(rawPrice);
      } catch {
        return ctx.reply("❌ Please enter a valid positive amount.");
      }

      setProductState(ctx.from.id, {
        ...state,
        price,
        step: "STOCK",
      });

      return ctx.reply("📦 Enter stock quantity.", {
        reply_markup: {
          force_reply: true,
        },
      });
    }

    // STOCK
    if (state.step === "STOCK") {
      const stock = Number(ctx.message.text);

      if (Number.isNaN(stock) || stock < 0) {
        return ctx.reply("❌ Invalid stock.");
      }

      setProductState(ctx.from.id, {
        ...state,
        stock,
        step: "CONFIRM",
      });

      return sendProductConfirmation(ctx);
    }

    if (state.step === "EDIT") {
      let value = ctx.message.text.trim();

      if (state.field === "price") {
        value = Number(value);

        if (Number.isNaN(value) || value <= 0) {
          return ctx.reply("Invalid price.");
        }
      }

      if (state.field === "stock") {
        value = Number(value);

        if (Number.isNaN(value) || value < 0) {
          return ctx.reply("Invalid stock.");
        }
      }

      await ProductService.update(state.productId, {
        [state.field]: value,
      });

      clearProductState(ctx.from.id);

      const product = await ProductService.getProduct(state.productId);

      await ctx.reply(productDetailsContent(product), {
        parse_mode: "HTML",

        reply_markup: productDetailsKeyboard(product).reply_markup,
      });
    }

    return next();
  });
}
