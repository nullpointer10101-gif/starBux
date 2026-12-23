const TelegramBot = require('node-telegram-bot-api');

let bot = null;

function startBot(webAppUrlOverride) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn('[Bot] TELEGRAM_BOT_TOKEN missing.');
    return null;
  }

  bot = new TelegramBot(token, { polling: true });
  const webAppUrl = webAppUrlOverride || process.env.WEBAPP_URL || 'http://localhost:3000';

  bot.onText(/\/start(?:\s+(.+))?/, async (msg, match) => {
    const chatId = msg.chat.id;
    const param = match?.[1] ? `?startapp=${encodeURIComponent(match[1])}` : '';
    const appLink = `${webAppUrl}${param}`;

    await bot.sendMessage(
      chatId,
      `⭐ <b>WELCOME TO STARBOX</b>\n\n` +
      `Earn <b>STBX</b> & real <b>GRAM (TON)</b> through daily check-ins, rewarded ads, partner tasks & 3 live 60fps arcade games!\n\n` +
      `🎁 Tap below to open <b>STARBOX</b> right now:`,
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🚀 OPEN STARBOX', web_app: { url: appLink } }]],
        },
      }
    ).catch(() => {});
  });

  bot.on('pre_checkout_query', (q) => {
    bot.answerPreCheckoutQuery(q.id, true).catch(() => {});
  });

  console.log('[Bot] @starboxnftbot live polling started.');
  return bot;
}

module.exports = { startBot, getBot: () => bot };
