const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false,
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
  { id: 'yt_sub', title: 'Subscribe on YouTube', subtitle: 'Watch, like & subscribe for STBX', category: 'youtube', reward_stbx: 1.2, reward_gram: 0, url: 'https://youtube.com', icon: 'youtube' },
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
  `);

  for (const t of SEED_TASKS) {
    await pool.query(
      `INSERT INTO tasks (id, title, subtitle, category, reward_stbx, reward_gram, url, icon, target)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO NOTHING`,
      [t.id, t.title, t.subtitle, t.category, t.reward_stbx, t.reward_gram, t.url, t.icon, t.target || 1]
    );
  }
}

module.exports = { pool, initDatabase, CHECKIN_DAYS };
