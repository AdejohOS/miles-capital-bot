export async function registerBotCommands(bot) {
  await bot.telegram.setMyCommands([
    {
      command: "start",
      description: "🚀 Start Miles Capital",
    },
    {
      command: "menu",
      description: "🏠 Open main menu",
    },
    {
      command: "help",
      description: "❓ Get help and support",
    },
  ]);
}
