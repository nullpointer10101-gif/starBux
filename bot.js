const TelegramBot = require('node-telegram-bot-api');
const { pool } = require('./db');

let bot = null;

function parseReferrerParam(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim();
  if (cleaned.startsWith('ref_sb_')) return cleaned.slice(7);
  if (cleaned.startsWith('ref_')) return cleaned.slice(4);
  if (cleaned.startsWith('sb_')) return cleaned.slice(3);
  return cleaned;
}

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
    const rawParam = match?.[1] ? String(match[1]).trim() : '';
    const param = rawParam ? `?ref=${encodeURIComponent(rawParam)}` : '';
    const appLink = `${webAppUrl}${param}`;

    // Pre-bind referral safely on /start so even Menu Button launches keep the referrer
    if (rawParam && msg.from?.id && process.env.DATABASE_URL) {
      const tid = String(msg.from.id);
      const refCandidate = parseReferrerParam(rawParam);
      if (refCandidate && refCandidate !== tid) {
        try {
          const refRes = await pool.query(
            'SELECT telegram_id FROM users WHERE telegram_id = $1 OR referral_code = $2 LIMIT 1',
            [refCandidate, rawParam.startsWith('ref_') ? rawParam.slice(4) : rawParam]
          );
          if (refRes.rows.length > 0 && refRes.rows[0].telegram_id !== tid) {
            await pool.query(
              `INSERT INTO users (telegram_id, username, first_name, stbx_balance, gram_balance, referral_code, referred_by)
               VALUES ($1,$2,$3,0,0,$4,$5)
               ON CONFLICT (telegram_id) DO NOTHING`,
              [
                tid,
                msg.from.username || '',
                msg.from.first_name || 'Member',
                `sb_${tid}`,
                refRes.rows[0].telegram_id,
              ]
            );
          }
        } catch (err) {
          console.warn('[Bot] referral pre-bind warning:', err.message);
        }
      }
    }

    await bot.sendMessage(
      chatId,
      `⭐ <b>WELCOME TO STARBX EARN</b>\n\n` +
      `Earn <b>STBX</b> & real <b>GRAM (TON)</b> through daily check-ins, rewarded ads, partner tasks & 3 live 60fps arcade games!\n\n` +
      `🎁 Join both channels & tap below to start:`,
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '📢 Main Channel', url: 'https://t.me/starbxearn' },
              { text: '💸 Payout Proofs', url: 'https://t.me/starbxpayouts' },
            ],
            [{ text: '🚀 OPEN STARBX EARN', web_app: { url: appLink } }],
          ],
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
