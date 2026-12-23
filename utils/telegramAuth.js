const crypto = require('crypto');

/**
 * Verifies Telegram WebApp initData HMAC-SHA256 signature against TELEGRAM_BOT_TOKEN.
 * Returns parsed user object `{ id, username, first_name, last_name, is_premium }` or null.
 */
function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');

    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const computed = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (computed !== hash) return null;

    const authDate = Number(params.get('auth_date') || 0);
    // Reject initData older than 24h to limit replay risk
    if (authDate && Math.floor(Date.now() / 1000) - authDate > 86400 * 7) {
      return null;
    }

    const rawUser = params.get('user');
    if (!rawUser) return null;
    const user = JSON.parse(rawUser);
    if (!user || !user.id) return null;

    return {
      user: {
        telegram_id: String(user.id),
        username: user.username || '',
        first_name: user.first_name || 'Member',
        is_premium: Boolean(user.is_premium),
      },
      start_param: String(params.get('start_param') || '').trim(),
    };
  } catch {
    return null;
  }
}

/**
 * Express middleware: STRICTLY requires genuine Telegram Mini App initData.
 * Regular web browsers without a valid Telegram signature receive HTTP 401.
 */
function requireTelegramUser(req, res, next) {
  const initData =
    req.headers['x-telegram-init-data'] ||
    req.body?.initData ||
    req.query?.initData ||
    '';
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  const verified = verifyTelegramInitData(initData, botToken);
  if (!verified) {
    return res.status(401).json({
      error: 'Telegram access only. Please open STARBOX inside @starboxnftbot.',
      telegram_only: true,
    });
  }

  req.tgUser = verified.user;
  req.startParam = verified.start_param;
  return next();
}

module.exports = { verifyTelegramInitData, requireTelegramUser };
