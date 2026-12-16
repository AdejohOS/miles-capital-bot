import { Markup } from "telegraf";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function styledButton(text, callbackData, style = "primary") {
  return {
    ...Markup.button.callback(text, callbackData),
    style,
  };
}
