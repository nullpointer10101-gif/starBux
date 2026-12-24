const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
});

const CHECKIN_DAYS = [
  { day: 1, reward: 0.3 },
  { day: 2, reward: 0.5 },
  { day: 3, reward: 0.8 },
  { day: 4, reward: 1.0 },
  { day: 5, reward: 1.5 },
  { day: 6, reward: 2.0 },
  { day: 7, reward: 5.0 },
];

const SEED_TASKS = [
  { id: 'feat_group', title: 'Join Official Group', subtitle: 'Chat with the STARBOX community', category: 'featured', reward_stbx: 1.5, reward_gram: 0, url: 'https://t.me/starboxnftbot', icon: 'users' },
  { id: 'feat_x', title: 'Follow STARBOX on X', subtitle: 'Daily codes & news updates', category: 'featured', reward_stbx: 1.5, reward_gram: 0, url: 'https://x.com', icon: 'x' },
  { id: 'feat_partner', title: 'Open Partner Mini App', subtitle: 'Try our featured launch partner', category: 'featured', reward_stbx: 1.25, reward_gram: 0, url: 'https://t.me/starboxnftbot', icon: 'sparkles' },
  { id: 'quick_story', title: 'Share to Telegram Story', subtitle: 'Post your STARBOX card once', category: 'quick', reward_stbx: 0.8, reward_gram: 0, url: 'https://t.me/starboxnftbot', icon: 'share' },
  { id: 'quest_ads', title: 'Watch 5 Ads Today', subtitle: 'Complete 5 rewarded ad views', category: 'quest', reward_stbx: 1.0, reward_gram: 0, url: '', icon: 'tv', target: 5 },
  { id: 'quest_arcade', title: 'Play 3 Arcade Runs', subtitle: 'Finish 3 games in StarBox Arcade', category: 'quest', reward_stbx: 0.8, reward_gram: 0, url: '', icon: 'gamepad', target: 3 },
  { id: 'quest_invite', title: 'Verify Your Wallet', subtitle: 'Complete 0.05 TON anti-bot check', category: 'quest', reward_stbx: 2.5, reward_gram: 0, url: '', icon: 'shield', target: 1 },
];

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id TEXT PRIMARY KEY,
      username TEXT,
      first_name TEXT,
      stbx_balance NUMERIC(14,4) DEFAULT 0,
      gram_balance NUMERIC(14,6) DEFAULT 0,
      is_verified BOOLEAN DEFAULT FALSE,
      has_game_pass BOOLEAN DEFAULT FALSE,
      game_pass_expires_at TIMESTAMPTZ,
      streak_day INT DEFAULT 1,
      last_checkin_date DATE,
      ads_1_today INT DEFAULT 0,
      ads_2_today INT DEFAULT 0,
      last_ad_date DATE,
      arcade_runs_today INT DEFAULT 0,
      last_game_date DATE,
      wallet_address TEXT DEFAULT '',
      referral_code TEXT UNIQUE,
      referred_by TEXT,
      referral_bonus_paid BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      category TEXT NOT NULL,
      reward_stbx NUMERIC(12,4) DEFAULT 0,
      reward_gram NUMERIC(12,6) DEFAULT 0,
      url TEXT DEFAULT '',
      icon TEXT DEFAULT 'gift',
      target INT DEFAULT 1,
      max_clicks INT DEFAULT 0,
      is_active BOOLEAN DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS task_claims (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      task_id TEXT NOT NULL REFERENCES tasks(id),
      claimed_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (telegram_id, task_id)
    );

    CREATE TABLE IF NOT EXISTS withdrawals (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      amount_gram NUMERIC(14,6) NOT NULL,
      wallet_address TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      tx_hash TEXT,
      requested_at TIMESTAMPTZ DEFAULT NOW(),
      processed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      delta_stbx NUMERIC(12,4) DEFAULT 0,
      delta_gram NUMERIC(12,6) DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS game_runs (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      game_key TEXT NOT NULL,
      reward_stbx NUMERIC(12,4) DEFAULT 0,
      run_date DATE DEFAULT CURRENT_DATE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS ton_deposits (
      tx_hash TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      amount_ton NUMERIC(14,6) NOT NULL,
      memo TEXT DEFAULT '',
      purpose TEXT DEFAULT 'deposit',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS ban_reason TEXT DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS deposited_gram_balance NUMERIC(14,6) DEFAULT 0;
    ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS amount_stbx NUMERIC(14,4) DEFAULT 0;
    ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS admin_note TEXT DEFAULT '';
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS max_clicks INT DEFAULT 0;

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS required_channels (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      sort_order INT DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS checkin_rewards (
      day INT PRIMARY KEY,
      reward NUMERIC(12,4) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS game_settings (
      key TEXT PRIMARY KEY,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      max_runs INT DEFAULT 5,
      max_reward_stbx NUMERIC(12,4) DEFAULT 0.45,
      locked BOOLEAN DEFAULT FALSE,
      sort_order INT DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS boost_plans_catalog (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price_gram NUMERIC(14,6) NOT NULL DEFAULT 0,
      validity_days INT NOT NULL DEFAULT 5,
      daily_stbx NUMERIC(12,2) NOT NULL DEFAULT 0,
      image TEXT DEFAULT '/plans/starter.jpg',
      grad TEXT DEFAULT 'grad-emerald',
      lip TEXT DEFAULT '#065F46',
      btn_color TEXT DEFAULT '#12A150',
      badge TEXT DEFAULT '5 DAYS',
      coming_soon BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN DEFAULT TRUE,
      sort_order INT DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS admin_broadcasts (
      id SERIAL PRIMARY KEY,
      audience TEXT DEFAULT 'all',
      message TEXT NOT NULL,
      button_text TEXT DEFAULT '',
      total_target INT DEFAULT 0,
      sent_count INT DEFAULT 0,
      failed_count INT DEFAULT 0,
      status TEXT DEFAULT 'done',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_game_runs_user_date ON game_runs (telegram_id, run_date);
    CREATE INDEX IF NOT EXISTS idx_users_referred_by ON users (referred_by);
    CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON activity_log (telegram_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_task_claims_user ON task_claims (telegram_id);
    CREATE INDEX IF NOT EXISTS idx_task_claims_task ON task_claims (task_id);
  `);

  for (const t of SEED_TASKS) {
    await pool.query(
      `INSERT INTO tasks (id, title, subtitle, category, reward_stbx, reward_gram, url, icon, target)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO NOTHING`,
      [t.id, t.title, t.subtitle, t.category, t.reward_stbx, t.reward_gram, t.url, t.icon, t.target || 1]
    );
  }
  await pool.query(`UPDATE tasks SET is_active = FALSE WHERE category = 'youtube' OR id = 'yt_sub'`);

  const defaultSettings = {
    app_name: 'STARBX EARN',
    bot_username: 'starboxnftbot',
    bot_url: 'https://t.me/starboxnftbot',
    cs_support_handle: '@Bonkcs99',
    cs_support_url: 'https://t.me/Bonkcs99',
    official_wallet: process.env.OFFICIAL_WALLET || 'UQA8f9SLFDfZy3-MbKJrA7cyDX_lea8E4aAm425WKkPVerc6',
    stbx_usd_price: String(process.env.STBX_USD_PRICE || '0.0032'),
    ton_usd_price: String(process.env.TON_USD_PRICE || '3.20'),
    verify_ton_amount: String(process.env.VERIFY_TON_AMOUNT || '0.05'),
    min_withdraw_stbx: '15',
    referral_bonus_stbx: '5',
    ads_1_max: '7',
    ads_1_reward: '0.5',
    ads_2_max: '8',
    ads_2_reward: '0.3',
    max_total_games_per_day: '15',
    game_cooldown_seconds: '15',
    maintenance_mode: 'false',
    maintenance_message: 'STARBX EARN is undergoing brief maintenance. Please check back shortly!',
    announcement_banner: '',
    auto_post_payout_proof: 'true',
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    await pool.query(
      `INSERT INTO app_settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING`,
      [k, v]
    );
  }

  const defaultChannels = [
    { id: 'main', username: 'starbxearn', title: 'STARBX EARN Official', url: 'https://t.me/starbxearn', sort_order: 1 },
    { id: 'payouts', username: 'starbxpayouts', title: 'STARBX Payout Proofs', url: 'https://t.me/starbxpayouts', sort_order: 2 },
  ];
  for (const ch of defaultChannels) {
    await pool.query(
      `INSERT INTO required_channels (id, username, title, url, is_active, sort_order)
       VALUES ($1,$2,$3,$4,TRUE,$5) ON CONFLICT (id) DO NOTHING`,
      [ch.id, ch.username, ch.title, ch.url, ch.sort_order]
    );
  }

  for (const d of CHECKIN_DAYS) {
    await pool.query(
      `INSERT INTO checkin_rewards (day, reward) VALUES ($1,$2) ON CONFLICT (day) DO NOTHING`,
      [d.day, d.reward]
    );
  }

  const defaultGames = [
    { id: 'g_sky_drop', key: 'sky_drop', name: 'Sky Drop', description: 'Drop gifts onto the neon pad', max_runs: 5, max_reward_stbx: 0.45, locked: false, sort_order: 1 },
    { id: 'g_neon_bowling', key: 'neon_bowling', name: 'Neon Bowling', description: 'Flick, curve & knock down pins', max_runs: 5, max_reward_stbx: 0.5, locked: false, sort_order: 2 },
    { id: 'g_pulse_catch', key: 'pulse_catch', name: 'Pulse Catch', description: 'Catch STBX coins, dodge bombs', max_runs: 5, max_reward_stbx: 0.45, locked: false, sort_order: 3 },
    { id: 'g_orbit_breaker', key: 'orbit_breaker', name: 'Orbit Breaker', description: 'Unlocking soon', max_runs: 0, max_reward_stbx: 0, locked: true, sort_order: 4 },
    { id: 'g_astro_slice', key: 'astro_slice', name: 'Astro Slice', description: 'Unlocking soon', max_runs: 0, max_reward_stbx: 0, locked: true, sort_order: 5 },
  ];
  for (const g of defaultGames) {
    await pool.query(
      `INSERT INTO game_settings (key, id, name, description, max_runs, max_reward_stbx, locked, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (key) DO NOTHING`,
      [g.key, g.id, g.name, g.description, g.max_runs, g.max_reward_stbx, g.locked, g.sort_order]
    );
  }

  const defaultPlans = [
    { key: 'starter_05', name: 'Starter Plan', price_gram: 0.5, validity_days: 5, daily_stbx: 108, image: '/plans/starter.jpg', grad: 'grad-emerald', lip: '#065F46', btn_color: '#12A150', badge: '5 DAYS', coming_soon: false, sort_order: 1 },
    { key: 'pro_1', name: 'Pro Plan', price_gram: 1, validity_days: 10, daily_stbx: 110, image: '/plans/pro.jpg', grad: 'grad-blue', lip: '#1E3A8A', btn_color: '#1D4ED8', badge: 'POPULAR', coming_soon: false, sort_order: 2 },
    { key: 'ultra_3', name: 'Ultra Plan', price_gram: 3, validity_days: 15, daily_stbx: 230, image: '/plans/ultra.jpg', grad: 'grad-pink', lip: '#831843', btn_color: '#C0267D', badge: 'BEST VALUE', coming_soon: false, sort_order: 3 },
    { key: 'apex_5', name: 'Apex Plan', price_gram: 5, validity_days: 20, daily_stbx: 300, image: '/plans/apex.jpg', grad: 'grad-gold', lip: '#B45309', btn_color: '#D97706', badge: 'MAX DAILY', coming_soon: false, sort_order: 4 },
    { key: 'elite_soon', name: 'Elite Plan', price_gram: 0, validity_days: 30, daily_stbx: 0, image: '/plans/elite.jpg', grad: 'grad-violet', lip: '#4C1D95', btn_color: '#6D28D9', badge: 'COMING SOON', coming_soon: true, sort_order: 5 },
  ];
  for (const p of defaultPlans) {
    await pool.query(
      `INSERT INTO boost_plans_catalog (key, name, price_gram, validity_days, daily_stbx, image, grad, lip, btn_color, badge, coming_soon, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE,$12) ON CONFLICT (key) DO NOTHING`,
      [p.key, p.name, p.price_gram, p.validity_days, p.daily_stbx, p.image, p.grad, p.lip, p.btn_color, p.badge, p.coming_soon, p.sort_order]
    );
  }
}

let _cache = null;
let _cacheAt = 0;

function invalidateDynamicCache() {
  _cache = null;
  _cacheAt = 0;
}

async function getDynamicState() {
  if (_cache && Date.now() - _cacheAt < 60000) return _cache;
  const [sRes, cRes, kRes, gRes, pRes] = await Promise.all([
    pool.query('SELECT key, value FROM app_settings'),
    pool.query('SELECT id, username, title, url, is_active, sort_order FROM required_channels WHERE is_active = TRUE ORDER BY sort_order ASC, id ASC'),
    pool.query('SELECT day, reward FROM checkin_rewards ORDER BY day ASC'),
    pool.query('SELECT key, id, name, description, max_runs, max_reward_stbx, locked, sort_order FROM game_settings ORDER BY sort_order ASC, key ASC'),
    pool.query('SELECT key, name, price_gram, validity_days, daily_stbx, image, grad, lip, btn_color, badge, coming_soon, is_active, sort_order FROM boost_plans_catalog WHERE is_active = TRUE ORDER BY sort_order ASC, key ASC'),
  ]);
  const settings = {};
  for (const row of sRes.rows) settings[row.key] = row.value;
  const checkin_days = kRes.rows.length > 0
    ? kRes.rows.map((r) => ({ day: Number(r.day), reward: Number(r.reward) }))
    : CHECKIN_DAYS;
  const games = gRes.rows.map((g) => ({
    id: g.id,
    key: g.key,
    name: g.name,
    desc: g.description || '',
    max_runs: Number(g.max_runs || 0),
    max_reward_stbx: Number(g.max_reward_stbx || 0),
    locked: Boolean(g.locked),
  }));
  const plans = pRes.rows.map((p) => ({
    key: p.key,
    name: p.name,
    price_gram: Number(p.price_gram || 0),
    validity_days: Number(p.validity_days || 5),
    daily_stbx: Number(p.daily_stbx || 0),
    image: p.image || '/plans/starter.jpg',
    grad: p.grad || 'grad-emerald',
    lip: p.lip || '#065F46',
    btnColor: p.btn_color || '#12A150',
    badge: p.badge || `${p.validity_days} DAYS`,
    coming_soon: Boolean(p.coming_soon),
  }));
  const channels = cRes.rows.map((c) => ({
    id: c.id,
    username: c.username.replace(/^@/, ''),
    title: c.title,
    url: c.url,
  }));
  _cache = { settings, checkin_days, games, plans, channels };
  _cacheAt = Date.now();
  return _cache;
}

module.exports = { pool, initDatabase, CHECKIN_DAYS, getDynamicState, invalidateDynamicCache };
