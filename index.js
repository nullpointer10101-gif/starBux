require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { pool, initDatabase, CHECKIN_DAYS, getDynamicState } = require('./db');
const { startBot } = require('./bot');
const { router: boostPlansRouter, initBoostPlanTables } = require('./routes/boostPlans');
const adminRouter = require('./routes/admin');
const { requireTelegramUser } = require('./utils/telegramAuth');
const { sendAutoTonPayout } = require('./utils/tonPayout');

const app = express();
const PORT = process.env.PORT || 4100;

const ADS_1_MAX = 7;
const ADS_2_MAX = 8;
const ADS_1_REWARD = 0.5;
const ADS_2_REWARD = 0.3;

const GAMES_CATALOG = [
  { id: 'g_sky_drop', key: 'sky_drop', name: 'Sky Drop', desc: 'Drop gifts onto the neon pad', max_runs: 5, locked: false, max_reward_stbx: 0.45 },
  { id: 'g_neon_bowling', key: 'neon_bowling', name: 'Neon Bowling', desc: 'Flick, curve & knock down pins', max_runs: 5, locked: false, max_reward_stbx: 0.5 },
  { id: 'g_pulse_catch', key: 'pulse_catch', name: 'Pulse Catch', desc: 'Catch STBX coins, dodge bombs', max_runs: 5, locked: false, max_reward_stbx: 0.45 },
  { id: 'g_orbit_breaker', key: 'orbit_breaker', name: 'Orbit Breaker', desc: 'Unlocking soon', max_runs: 0, locked: true, max_reward_stbx: 0 },
  { id: 'g_astro_slice', key: 'astro_slice', name: 'Astro Slice', desc: 'Unlocking soon', max_runs: 0, locked: true, max_reward_stbx: 0 },
];

const roundStbx = (v) => Math.round(Number(v || 0) * 10000) / 10000;
const roundGram = (v) => Math.round(Number(v || 0) * 1000000) / 1000000;

function getConfig(state = null) {
  const s = state?.settings || {};
  const now = new Date();
  const nextMidnightUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const resetSeconds = Math.max(60, Math.floor((nextMidnightUtc - now.getTime()) / 1000));
  return {
    app_name: s.app_name || 'STARBX EARN',
    bot_username: s.bot_username || 'starboxnftbot',
    bot_url: s.bot_url || 'https://t.me/starboxnftbot',
    cs_support_handle: s.cs_support_handle || '@Bonkcs99',
    cs_support_url: s.cs_support_url || 'https://t.me/Bonkcs99',
    stbx_usd_price: Number(s.stbx_usd_price || process.env.STBX_USD_PRICE || 0.0032),
    ton_usd_price: Number(s.ton_usd_price || process.env.TON_USD_PRICE || 3.20),
    verify_ton_amount: Number(s.verify_ton_amount || process.env.VERIFY_TON_AMOUNT || 0.03),
    min_withdraw_stbx: Number(s.min_withdraw_stbx || 15),
    referral_bonus_stbx: Number(s.referral_bonus_stbx || 5),
    official_wallet: s.official_wallet || process.env.OFFICIAL_WALLET || 'UQA8f9SLFDfZy3-MbKJrA7cyDX_lea8E4aAm425WKkPVerc6',
    ads_1_max: Number(s.ads_1_max || ADS_1_MAX),
    ads_2_max: Number(s.ads_2_max || ADS_2_MAX),
    ads_1_reward: Number(s.ads_1_reward || ADS_1_REWARD),
    ads_2_reward: Number(s.ads_2_reward || ADS_2_REWARD),
    max_total_games_per_day: Number(s.max_total_games_per_day || 15),
    game_cooldown_seconds: Number(s.game_cooldown_seconds || 15),
    maintenance_mode: String(s.maintenance_mode || 'false') === 'true',
    maintenance_message: s.maintenance_message || 'Maintenance in progress.',
    announcement_banner: s.announcement_banner || '',
    reset_seconds: resetSeconds,
  };
}

function formatRelativeTime(dateVal) {
  if (!dateVal) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateVal).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

async function ensureUser(client, tgUser, startParam = '') {
  const { telegram_id, username, first_name } = tgUser;
  const existing = await client.query('SELECT * FROM users WHERE telegram_id = $1 FOR UPDATE', [telegram_id]);
  if (existing.rows.length > 0) {
    const upd = await client.query(
      `UPDATE users
       SET username = CASE WHEN $2 <> '' THEN $2 ELSE username END,
           first_name = CASE WHEN $3 <> '' THEN $3 ELSE first_name END
       WHERE telegram_id = $1
       RETURNING *`,
      [telegram_id, username || '', first_name || '']
    );
    return upd.rows[0];
  }

  let referredBy = null;
  if (startParam) {
    const raw = String(startParam).trim();
    const candidateTid = raw.startsWith('ref_sb_')
      ? raw.slice(7)
      : raw.startsWith('ref_')
        ? raw.slice(4)
        : raw.startsWith('sb_')
          ? raw.slice(3)
          : raw;
    const candidateCode = raw.startsWith('ref_') ? raw.slice(4) : raw;
    if (candidateTid && candidateTid !== telegram_id) {
      const refRes = await client.query(
        'SELECT telegram_id FROM users WHERE telegram_id = $1 OR referral_code = $2 LIMIT 1',
        [candidateTid, candidateCode]
      );
      if (refRes.rows.length > 0 && refRes.rows[0].telegram_id !== telegram_id) {
        referredBy = refRes.rows[0].telegram_id;
      }
    }
  }

  const refCode = `sb_${telegram_id}`;
  const ins = await client.query(
    `INSERT INTO users (telegram_id, username, first_name, stbx_balance, gram_balance, referral_code, referred_by)
     VALUES ($1,$2,$3,0,0,$4,$5)
     RETURNING *`,
    [telegram_id, username || '', first_name || 'Member', refCode, referredBy]
  );
  return ins.rows[0];
}

async function buildBootstrapPayload(telegramId) {
  const today = new Date().toISOString().slice(0, 10);

  const [state, uRes] = await Promise.all([
    getDynamicState(),
    pool.query('SELECT * FROM users WHERE telegram_id = $1', [telegramId]),
  ]);
  const u = uRes.rows[0];
  if (!u.is_verified) {
    const validRefRes = await pool.query(
      `SELECT u2.telegram_id
       FROM users u2
       WHERE u2.referred_by = $1
         AND (SELECT COUNT(*) FROM game_runs gr WHERE gr.telegram_id = u2.telegram_id) >= 3
         AND (SELECT COUNT(*) FROM task_claims tc WHERE tc.telegram_id = u2.telegram_id) >= 3
       LIMIT 1`,
      [telegramId]
    );
    if (validRefRes.rows.length > 0) {
      await pool.query(`UPDATE users SET is_verified = TRUE WHERE telegram_id = $1`, [telegramId]);
      await pool.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Account Verified (1 Valid Referral)','verify',0)`,
        [telegramId]
      );
      u.is_verified = true;
    }
  }
  const cfg = getConfig(state);
  const refBonus = cfg.referral_bonus_stbx;

  const lastCheckin = u.last_checkin_date ? new Date(u.last_checkin_date).toISOString().slice(0, 10) : null;
  const checkedInToday = lastCheckin === today;

  const lastAdDate = u.last_ad_date ? new Date(u.last_ad_date).toISOString().slice(0, 10) : null;
  const ads1Today = lastAdDate === today ? Number(u.ads_1_today || 0) : 0;
  const ads2Today = lastAdDate === today ? Number(u.ads_2_today || 0) : 0;

  const lastGameDate = u.last_game_date ? new Date(u.last_game_date).toISOString().slice(0, 10) : null;
  const arcadeRunsToday = lastGameDate === today ? Number(u.arcade_runs_today || 0) : 0;

  // Expire finished boost plans so the client always gets accurate active state
  await pool.query(
    `UPDATE user_boost_plans SET status = 'expired'
     WHERE telegram_id = $1 AND status = 'active' AND (expires_at <= NOW() OR claims_done >= validity_days)`,
    [telegramId]
  );

  const [tasksRes, claimsRes, runsRes, friendsStatsRes, friendsRes, activityRes, activePlansRes, lastWdRes] = await Promise.all([
    pool.query(
      `SELECT t.*, (SELECT COUNT(*)::int FROM task_claims c WHERE c.task_id = t.id) AS claim_count
       FROM tasks t
       WHERE t.is_active = TRUE
         AND (COALESCE(t.max_clicks, 0) <= 0
              OR (SELECT COUNT(*) FROM task_claims c2 WHERE c2.task_id = t.id) < t.max_clicks)
       ORDER BY t.id ASC`
    ),
    pool.query('SELECT task_id FROM task_claims WHERE telegram_id = $1', [telegramId]),
    pool.query(
      `SELECT game_key, COUNT(*)::int AS cnt FROM game_runs WHERE telegram_id = $1 AND run_date = CURRENT_DATE GROUP BY game_key`,
      [telegramId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total_friends,
              COUNT(*) FILTER (WHERE is_verified)::int AS active_friends,
              COUNT(*) FILTER (WHERE referral_bonus_paid)::int AS paid_friends
       FROM users WHERE referred_by = $1`,
      [telegramId]
    ),
    pool.query(
      `SELECT telegram_id, username, first_name, is_verified, referral_bonus_paid, created_at
       FROM users WHERE referred_by = $1 ORDER BY created_at DESC LIMIT 30`,
      [telegramId]
    ),
    pool.query(
      `SELECT id, title, type, delta_stbx, delta_gram, created_at
       FROM activity_log WHERE telegram_id = $1 ORDER BY id DESC LIMIT 25`,
      [telegramId]
    ),
    pool.query(
      `SELECT * FROM user_boost_plans WHERE telegram_id = $1 AND status = 'active' ORDER BY id DESC`,
      [telegramId]
    ),
    pool.query(
      `SELECT requested_at FROM withdrawals WHERE telegram_id = $1 ORDER BY id DESC LIMIT 1`,
      [telegramId]
    ),
  ]);

  const claimedSet = new Set(claimsRes.rows.map((r) => r.task_id));
  const runsByKey = {};
  for (const r of runsRes.rows) runsByKey[r.game_key] = r.cnt;

  const totalAdsToday = ads1Today + ads2Today;
  const tasks = tasksRes.rows.map((t) => {
    const claimed = claimedSet.has(t.id);
    const target = Number(t.target || 1);
    let progress = claimed ? target : 0;
    let completed = claimed;
    if (!claimed && t.id === 'quest_ads') {
      progress = Math.min(target, totalAdsToday);
      completed = progress >= target;
    } else if (!claimed && t.id === 'quest_arcade') {
      progress = Math.min(target, arcadeRunsToday);
      completed = progress >= target;
    } else if (!claimed && t.id === 'quest_invite') {
      progress = u.is_verified ? 1 : 0;
      completed = Boolean(u.is_verified);
    } else if (!claimed && (t.category === 'featured' || t.category === 'quick' || t.category === 'youtube')) {
      completed = false;
    }
    return {
      id: t.id,
      title: t.title,
      subtitle: t.subtitle || '',
      category: t.category,
      reward_stbx: Number(t.reward_stbx || 0),
      reward_gram: 0,
      url: t.url || '',
      icon: t.icon || 'gift',
      progress: t.category === 'quest' ? progress : undefined,
      target: t.category === 'quest' ? target : undefined,
      clicks_done: Number(t.claim_count || 0),
      max_clicks: Number(t.max_clicks || 0),
      completed,
      claimed,
    };
  });

  const extraPassRuns = u.has_game_pass ? 5 : 0;
  const dynamicGames = state.games && state.games.length ? state.games : GAMES_CATALOG;
  const games = dynamicGames.map((g) => {
    if (g.locked) return { ...g, runs_left: 0 };
    const maxRuns = g.max_runs + extraPassRuns;
    const used = runsByKey[g.key] || 0;
    return { ...g, max_runs: maxRuns, runs_left: Math.max(0, maxRuns - used) };
  });

  const palette = ['#3B82F6', '#EC4899', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4'];
  const friends = friendsRes.rows.map((f, idx) => {
    const handle = f.username ? `@${f.username}` : (f.first_name || `User ${f.telegram_id.slice(-4)}`);
    const initials = (f.first_name || f.username || 'U').slice(0, 2).toUpperCase();
    return {
      id: f.telegram_id,
      username: handle,
      initials,
      color: palette[idx % palette.length],
      joined_ago: formatRelativeTime(f.created_at),
      status: f.is_verified ? 'verified' : 'pending',
      earned_stbx: f.referral_bonus_paid ? refBonus : 0,
    };
  });

  const totalFriendsCount = Number(friendsStatsRes.rows[0]?.total_friends || 0);
  const activeFriendsCount = Number(friendsStatsRes.rows[0]?.active_friends || 0);
  const refEarnedStbx = Number(friendsStatsRes.rows[0]?.paid_friends || 0) * refBonus;

  const activity = activityRes.rows.map((a) => ({
    id: String(a.id),
    title: a.title,
    type: a.type,
    delta_stbx: Number(a.delta_stbx || 0),
    delta_gram: Number(a.delta_gram || 0),
    timestamp: formatRelativeTime(a.created_at),
  }));

  const joinedLabel = new Date(u.created_at || Date.now()).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });

  const workshopPct = Math.min(
    100,
    Math.round(
      ((checkedInToday ? 1 : 0) / 7) * 35 +
      (Math.min(15, totalAdsToday) / 15) * 35 +
      (Math.min(3, activeFriendsCount) / 3) * 30
    )
  );

  return {
    user: {
      telegram_id: u.telegram_id,
      username: u.username || `id${u.telegram_id}`,
      first_name: u.first_name || 'Member',
      stbx_balance: Number(u.stbx_balance || 0),
      gram_balance: Number(u.gram_balance || 0),
      deposited_gram_balance: Number(u.deposited_gram_balance || 0),
      is_verified: Boolean(u.is_verified),
      has_game_pass: Boolean(u.has_game_pass),
      streak_day: Number(u.streak_day || 1),
      checked_in_today: checkedInToday,
      ads_1_today: ads1Today,
      ads_2_today: ads2Today,
      workshop_progress_pct: workshopPct,
      joined_at: joinedLabel,
      wallet_address: u.wallet_address || '',
      referral_code: u.referral_code || `sb_${u.telegram_id}`,
      total_friends: totalFriendsCount,
      active_friends: activeFriendsCount,
      referral_earned_stbx: refEarnedStbx,
      arcade_runs_today: arcadeRunsToday,
      next_withdraw_at:
        lastWdRes.rows[0]?.created_at &&
          new Date(lastWdRes.rows[0].created_at).getTime() + 86400000 > Date.now()
          ? new Date(new Date(lastWdRes.rows[0].created_at).getTime() + 86400000).toISOString()
          : null,
    },
    tasks,
    games,
    friends,
    activity,
    checkin_days: state.checkin_days || CHECKIN_DAYS,
    plans: state.plans || [],
    active_plans: activePlansRes.rows.map((p) => ({
      id: p.id,
      plan_key: p.plan_key,
      price_gram: Number(p.price_gram || 0),
      daily_stbx: Number(p.daily_stbx || 0),
      validity_days: Number(p.validity_days || 0),
      claims_done: Number(p.claims_done || 0),
      last_claim_at: p.last_claim_at,
      started_at: p.started_at,
      expires_at: p.expires_at,
      status: p.status,
    })),
    deposited_gram_balance: Number(u.deposited_gram_balance || 0),
    workshop_milestones: [
      { id: 'wm_streak', title: 'Daily Check-In Streak', detail: 'Check in 7 days in a row', current: Math.min(7, Number(u.streak_day || 1) - (checkedInToday ? 0 : 1)), target: 7, pct_weight: 35 },
      { id: 'wm_ads', title: 'Watch & Earn Ads', detail: 'Complete 15 rewarded ads', current: Math.min(15, totalAdsToday), target: 15, pct_weight: 35 },
      { id: 'wm_refs', title: 'Verified Friends', detail: 'Invite 3 friends who verify', current: Math.min(3, activeFriendsCount), target: 3, pct_weight: 30 },
    ],
    config: cfg,
  };
}

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Serve Web Admin Panel (browser-only, NO Telegram required)
app.use('/admin', express.static(path.join(__dirname, 'public', 'admin')));
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// Public health & config endpoints
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'STARBX EARN API', ts: new Date().toISOString() });
});

app.get('/api/config', async (req, res) => {
  try {
    const state = process.env.DATABASE_URL ? await getDynamicState() : null;
    res.json(getConfig(state));
  } catch {
    res.json(getConfig());
  }
});

// Require DB for all stateful routes below
app.use('/api/*', (req, res, next) => {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured yet.' });
  }
  next();
});

// Web Admin REST API (protected by ADMIN_PASSWORD, NO Telegram auth)
app.use('/api/admin', adminRouter);

const REQUIRED_CHANNELS = [
  { id: 'main', username: 'starbxearn', title: 'STARBX EARN Official', url: 'https://t.me/starbxearn' },
  { id: 'payouts', username: 'starbxpayouts', title: 'STARBX Payout Proofs', url: 'https://t.me/starbxpayouts' },
];

const _channelCache = new Map();

async function checkRequiredChannels(telegramId, force = false) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return { all_joined: true, missing_channels: [] };
  }
  const cached = _channelCache.get(telegramId);
  if (!force && cached && cached.all_joined && Date.now() - cached.at < 45000) {
    return { all_joined: true, missing_channels: [] };
  }
  let channels = REQUIRED_CHANNELS;
  try {
    const state = await getDynamicState();
    if (Array.isArray(state.channels)) channels = state.channels;
  } catch { }
  if (!channels.length) return { all_joined: true, missing_channels: [] };

  const activeStatuses = new Set(['creator', 'administrator', 'member', 'restricted']);
  const checks = await Promise.all(
    channels.map(async (ch) => {
      try {
        const url = `https://api.telegram.org/bot${token}/getChatMember?chat_id=@${ch.username}&user_id=${encodeURIComponent(telegramId)}`;
        const r = await fetch(url, { signal: AbortSignal.timeout(3500) });
        const json = await r.json();
        const status = json?.result?.status || '';
        const joined = Boolean(json?.ok && activeStatuses.has(status));
        return { ch, joined, status };
      } catch (err) {
        console.warn(`[ChannelGate] Failed checking @${ch.username}:`, err.message);
        return { ch, joined: false, status: 'error' };
      }
    })
  );
  const missing = checks.filter((x) => !x.joined).map((x) => x.ch);
  const result = { all_joined: missing.length === 0, missing_channels: missing };
  _channelCache.set(telegramId, { ...result, at: Date.now() });
  return result;
}

// STRICT Telegram-only auth gate for ALL user endpoints
app.post('/api/bootstrap', requireTelegramUser, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureUser(client, req.tgUser, req.startParam || req.body?.start_param || '');
    await client.query('COMMIT');
    const [payload, gate] = await Promise.all([
      buildBootstrapPayload(req.tgUser.telegram_id),
      checkRequiredChannels(req.tgUser.telegram_id, true),
    ]);
    payload.channel_gate = gate;
    res.json(payload);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[Bootstrap] error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  } finally {
    client.release();
  }
});

app.post('/api/check-channels', requireTelegramUser, async (req, res) => {
  try {
    const gate = await checkRequiredChannels(req.tgUser.telegram_id, true);
    res.json({ ok: gate.all_joined, ...gate });
  } catch (err) {
    console.error('[CheckChannels] error:', err.message);
    res.status(500).json({ ok: false, all_joined: false, missing_channels: REQUIRED_CHANNELS, message: 'Could not verify right now. Try again.' });
  }
});

app.post('/api/checkin', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    const today = new Date().toISOString().slice(0, 10);
    const last = u.last_checkin_date ? new Date(u.last_checkin_date).toISOString().slice(0, 10) : null;
    if (last === today) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'Already claimed today', data });
    }
    const state = await getDynamicState();
    const checkinDays = state.checkin_days || CHECKIN_DAYS;
    const dayInfo = checkinDays.find((d) => d.day === Number(u.streak_day || 1)) || checkinDays[0];
    const nextDay = Number(u.streak_day || 1) >= 7 ? 1 : Number(u.streak_day || 1) + 1;
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance + $2, streak_day = $3, last_checkin_date = CURRENT_DATE WHERE telegram_id = $1`,
      [tid, dayInfo.reward, nextDay]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'checkin',$3)`,
      [tid, `Daily Check-In · Day ${dayInfo.day}`, dayInfo.reward]
    );
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    res.json({ ok: true, reward: dayInfo.reward, data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/ad', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const slot = Number(req.body?.slot) === 2 ? 2 : 1;
  const state = await getDynamicState();
  const cfg = getConfig(state);
  const maxViews = slot === 1 ? cfg.ads_1_max : cfg.ads_2_max;
  const reward = slot === 1 ? cfg.ads_1_reward : cfg.ads_2_reward;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    const today = new Date().toISOString().slice(0, 10);
    const lastAdDate = u.last_ad_date ? new Date(u.last_ad_date).toISOString().slice(0, 10) : null;
    const ads1 = lastAdDate === today ? Number(u.ads_1_today || 0) : 0;
    const ads2 = lastAdDate === today ? Number(u.ads_2_today || 0) : 0;
    const curr = slot === 1 ? ads1 : ads2;

    if (curr >= maxViews) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'Daily limit reached for this slot', data });
    }

    await client.query(
      `UPDATE users
       SET stbx_balance = stbx_balance + $2,
           ads_1_today = $3,
           ads_2_today = $4,
           last_ad_date = CURRENT_DATE
       WHERE telegram_id = $1`,
      [tid, reward, slot === 1 ? ads1 + 1 : ads1, slot === 2 ? ads2 + 1 : ads2]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'ad',$3)`,
      [tid, `Watch & Earn #${slot}`, reward]
    );
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    res.json({ ok: true, reward, data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/task', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const taskId = String(req.body?.id || '');
  if (!taskId) return res.status(400).json({ ok: false, message: 'Missing task id' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await ensureUser(client, req.tgUser);
    const tRes = await client.query('SELECT * FROM tasks WHERE id = $1 AND is_active = TRUE FOR UPDATE', [taskId]);
    if (tRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, message: 'Task not found' });
    }
    const task = tRes.rows[0];
    const maxClicks = Number(task.max_clicks || 0);
    if (maxClicks > 0) {
      const cntRes = await client.query('SELECT COUNT(*)::int AS cnt FROM task_claims WHERE task_id = $1', [taskId]);
      if (Number(cntRes.rows[0]?.cnt || 0) >= maxClicks) {
        await client.query('ROLLBACK');
        const data = await buildBootstrapPayload(tid);
        return res.status(400).json({ ok: false, message: 'Task click limit reached — this task is no longer available', data });
      }
    }
    const ins = await client.query(
      `INSERT INTO task_claims (telegram_id, task_id) VALUES ($1,$2) ON CONFLICT (telegram_id, task_id) DO NOTHING RETURNING id`,
      [tid, taskId]
    );
    if (ins.rows.length === 0) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'Task already claimed', data });
    }
    const rewardStbx = Number(task.reward_stbx || 0);
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance + $2 WHERE telegram_id = $1`,
      [tid, rewardStbx]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'task',$3)`,
      [tid, task.title, rewardStbx]
    );
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    // The task may have just hit its global click limit and disappeared from the
    // payload — still return a usable task object for the claim animation/toast.
    const updatedTask = data.tasks.find((t) => t.id === taskId) || {
      id: task.id,
      title: task.title,
      subtitle: task.subtitle || '',
      category: task.category,
      reward_stbx: rewardStbx,
      reward_gram: 0,
      url: task.url || '',
      icon: task.icon || 'gift',
      clicks_done: maxClicks > 0 ? maxClicks : 0,
      max_clicks: maxClicks,
      completed: true,
      claimed: true,
    };
    res.json({ ok: true, task: updatedTask, data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/game', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const key = String(req.body?.key || '');
  const state = await getDynamicState();
  const cfg = getConfig(state);
  const catalog = state.games && state.games.length ? state.games : GAMES_CATALOG;
  const game = catalog.find((g) => g.key === key && !g.locked);
  if (!game) return res.status(400).json({ ok: false, message: 'Game unavailable' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    const maxRuns = game.max_runs + (u.has_game_pass ? 5 : 0);
    const maxTotalRuns = cfg.max_total_games_per_day + (u.has_game_pass ? 15 : 0);
    const cooldownMs = Math.max(0, cfg.game_cooldown_seconds) * 1000;

    // Anti-spam: dynamic cooldown between game claims
    const lastRunRes = await client.query(
      `SELECT created_at FROM game_runs WHERE telegram_id = $1 ORDER BY id DESC LIMIT 1`,
      [tid]
    );
    if (lastRunRes.rows.length > 0 && cooldownMs > 0) {
      const elapsedMs = Date.now() - new Date(lastRunRes.rows[0].created_at).getTime();
      if (elapsedMs < cooldownMs) {
        const waitSec = Math.ceil((cooldownMs - elapsedMs) / 1000);
        await client.query('ROLLBACK');
        const data = await buildBootstrapPayload(tid);
        return res.status(429).json({ ok: false, message: `Please wait ${waitSec}s before claiming next game.`, data });
      }
    }

    // Strict total daily run cap across all games
    const totalUsedRes = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM game_runs WHERE telegram_id = $1 AND run_date = CURRENT_DATE`,
      [tid]
    );
    if (totalUsedRes.rows[0].cnt >= maxTotalRuns) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: `Daily arcade limit reached (${maxTotalRuns}/${maxTotalRuns}).`, data });
    }

    const usedRes = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM game_runs WHERE telegram_id = $1 AND game_key = $2 AND run_date = CURRENT_DATE`,
      [tid, key]
    );
    if (usedRes.rows[0].cnt >= maxRuns) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'No runs left today for this game', data });
    }
    const baseReward = Math.max(0.05, Math.min(game.max_reward_stbx, Number(req.body?.score) || 0.2));
    const reward = roundStbx(baseReward * (u.has_game_pass ? 1.2 : 1.0));
    await client.query(
      `INSERT INTO game_runs (telegram_id, game_key, reward_stbx) VALUES ($1,$2,$3)`,
      [tid, key, reward]
    );
    const today = new Date().toISOString().slice(0, 10);
    const lastGameDate = u.last_game_date ? new Date(u.last_game_date).toISOString().slice(0, 10) : null;
    const prevRuns = lastGameDate === today ? Number(u.arcade_runs_today || 0) : 0;
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance + $2, arcade_runs_today = $3, last_game_date = CURRENT_DATE WHERE telegram_id = $1`,
      [tid, reward, prevRuns + 1]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'game',$3)`,
      [tid, game.name, reward]
    );
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    res.json({ ok: true, reward, bonusApplied: Boolean(u.has_game_pass), data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/convert', requireTelegramUser, async (req, res) => {
  return res.status(410).json({ ok: false, message: 'Convert is disabled. Please withdraw STBX directly.' });
  const tid = req.tgUser.telegram_id;
  const stbxAmt = Number(req.body?.amount || 0);
  if (!Number.isFinite(stbxAmt) || stbxAmt <= 0) {
    return res.status(400).json({ ok: false, message: 'Enter a valid STBX amount' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    if (Number(u.stbx_balance) < stbxAmt) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'Insufficient STBX balance', data });
    }
    const state = await getDynamicState();
    const cfg = getConfig(state);
    const gramOut = roundGram((stbxAmt * cfg.stbx_usd_price) / cfg.ton_usd_price);
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance - $2, gram_balance = gram_balance + $3 WHERE telegram_id = $1`,
      [tid, stbxAmt, gramOut]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx, delta_gram) VALUES ($1,$2,'convert',$3,$4)`,
      [tid, `Converted ${stbxAmt} STBX → GRAM`, -stbxAmt, gramOut]
    );
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    res.json({ ok: true, gramOut, data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/verify-wallet', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    if (!u.is_verified) {
      const validRefRes = await client.query(
        `SELECT u2.telegram_id
         FROM users u2
         WHERE u2.referred_by = $1
           AND (SELECT COUNT(*) FROM game_runs gr WHERE gr.telegram_id = u2.telegram_id) >= 3
           AND (SELECT COUNT(*) FROM task_claims tc WHERE tc.telegram_id = u2.telegram_id) >= 3
         LIMIT 1`,
        [tid]
      );
      if (validRefRes.rows.length === 0) {
        await client.query('ROLLBACK');
        const data = await buildBootstrapPayload(tid);
        return res.status(400).json({
          ok: false,
          message: 'Invite at least 1 friend who plays 3 games & completes 3 tasks to verify!',
          data,
        });
      }
      await client.query(`UPDATE users SET is_verified = TRUE WHERE telegram_id = $1`, [tid]);
      await client.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Account Verified (1 Valid Referral)','verify',0)`,
        [tid]
      );
      if (u.referred_by && !u.referral_bonus_paid) {
        const payRes = await client.query(
          `UPDATE users SET referral_bonus_paid = TRUE WHERE telegram_id = $1 AND referral_bonus_paid = FALSE RETURNING referred_by`,
          [tid]
        );
        if (payRes.rows.length > 0 && payRes.rows[0].referred_by) {
          const refTid = payRes.rows[0].referred_by;
          await client.query(`UPDATE users SET stbx_balance = stbx_balance + 5 WHERE telegram_id = $1`, [refTid]);
          await client.query(
            `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Referral Verified Bonus','referral',5)`,
            [refTid]
          );
        }
      }
    }
    await client.query('COMMIT');

    const data = await buildBootstrapPayload(tid);
    res.json({ ok: true, referral_bonus_stbx: 5, data });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/withdraw', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const amountStbx = Number(req.body?.amount_stbx ?? req.body?.amount ?? 0);
  const wallet = String(req.body?.wallet || '').trim();
  const state = await getDynamicState();
  const cfg = getConfig(state);
  const MIN_STBX = cfg.min_withdraw_stbx || 15;
  if (amountStbx < MIN_STBX) return res.status(400).json({ ok: false, message: `Minimum withdrawal is ${MIN_STBX} STBX` });
  if (!wallet || (!wallet.startsWith('UQ') && !wallet.startsWith('EQ')) || wallet.length < 18) {
    return res.status(400).json({ ok: false, message: 'Enter a valid TON wallet address (UQ... / EQ...)' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await ensureUser(client, req.tgUser);
    if (!u.is_verified) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(403).json({ ok: false, message: `Complete one-time ${cfg.verify_ton_amount} TON wallet verification first.`, data });
    }
    const lastWd = await client.query(
      `SELECT requested_at FROM withdrawals WHERE telegram_id = $1 ORDER BY id DESC LIMIT 1`,
      [tid]
    );
    if (lastWd.rows.length > 0) {
      const nextAt = new Date(lastWd.rows[0].requested_at).getTime() + 24 * 60 * 60 * 1000;
      if (Date.now() < nextAt) {
        const remSec = Math.ceil((nextAt - Date.now()) / 1000);
        const h = Math.floor(remSec / 3600);
        const m = Math.floor((remSec % 3600) / 60);
        await client.query('ROLLBACK');
        const data = await buildBootstrapPayload(tid);
        return res.status(429).json({
          ok: false,
          message: `1 withdrawal per day limit. Next withdrawal in ${h}h ${m}m.`,
          data,
        });
      }
    }
    if (Number(u.stbx_balance) < amountStbx) {
      await client.query('ROLLBACK');
      const data = await buildBootstrapPayload(tid);
      return res.status(400).json({ ok: false, message: 'Insufficient STBX balance', data });
    }
    const gramOut = roundGram((amountStbx * cfg.stbx_usd_price) / cfg.ton_usd_price);
    const isAutoApproved = amountStbx <= 50;
    await client.query(`UPDATE users SET stbx_balance = stbx_balance - $2, wallet_address = $3 WHERE telegram_id = $1`, [tid, amountStbx, wallet]);
    const wd = await client.query(
      `INSERT INTO withdrawals (telegram_id, amount_gram, amount_stbx, wallet_address, status, admin_note, processed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        tid,
        gramOut,
        amountStbx,
        wallet,
        isAutoApproved ? 'paid' : 'pending',
        isAutoApproved ? 'Auto-approved (<= 50 STBX)' : null,
        isAutoApproved ? new Date() : null,
      ]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx, delta_gram) VALUES ($1,$2,'withdraw',$3,0)`,
      [
        tid,
        isAutoApproved
          ? `Withdrawal Paid (${gramOut.toFixed(4)} TON)`
          : `Payout Queued · ${wallet.slice(0, 6)}...${wallet.slice(-4)}`,
        -amountStbx,
      ]
    );
    await client.query('COMMIT');

    // If auto-approved (<= 20 STBX) and HOT_WALLET_MNEMONIC is set, send TON on-chain with "🎁 StarBox Payout" memo
    if (isAutoApproved && process.env.HOT_WALLET_MNEMONIC) {
      sendAutoTonPayout(wallet, gramOut, '🎁 StarBox Payout').catch((e) =>
        console.warn('[AutoPayout] Failed:', e.message)
      );
    }

    // Notify Admin Telegram ID about withdrawal request (auto-approved or pending)
    const adminTgId = process.env.ADMIN_TELEGRAM_ID || cfg.admin_telegram_id;
    if (adminTgId && process.env.TELEGRAM_BOT_TOKEN) {
      const uname = req.tgUser?.username ? `@${req.tgUser.username}` : (req.tgUser?.first_name || 'User');
      const adminMsg =
        `${isAutoApproved ? '⚡ <b>AUTO-APPROVED WITHDRAWAL (≤ 50 STBX)</b>' : '🔔 <b>NEW WITHDRAWAL REQUEST (MANUAL)</b>'}\n\n` +
        `👤 <b>User:</b> ${uname} (<code>${tid}</code>)\n` +
        `🪙 <b>STBX:</b> <b>${amountStbx} STBX</b>\n` +
        `💎 <b>TON/GRAM:</b> <b>${gramOut} TON</b>\n` +
        `👛 <b>Wallet:</b> <code>${wallet}</code>\n` +
        `🆔 <b>Request ID:</b> #${wd.rows[0]?.id || ''}`;
      fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: adminTgId,
          text: adminMsg,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      }).catch((e) => console.warn('Admin withdraw notify failed:', e.message));
    }

    // Notify the user directly via Telegram Bot when auto-approved + post to @starbxpayouts
    if (isAutoApproved && process.env.TELEGRAM_BOT_TOKEN) {
      const tonviewerWalletUrl = `https://tonviewer.com/${encodeURIComponent(wallet)}`;
      const userMsg =
        `✅ <b>Your Withdrawal Has Been Approved &amp; Processed!</b>\n\n` +
        `💎 <b>Amount:</b> <b>${gramOut.toFixed(4)} TON</b> (<i>Tonkeeper</i>)\n` +
        `👛 <b>Wallet:</b> <code>${wallet}</code>\n` +
        `🔗 <a href="${tonviewerWalletUrl}">View Transaction on Tonviewer →</a>\n\n` +
        `Thank you for playing <b>STARBX EARN</b>!`;
      fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tid,
          text: userMsg,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      }).catch((e) => console.warn('User auto-payout DM failed:', e.message));

      // Post payout proof to @starbxpayouts
      (async () => {
        try {
          const payoutCh = (cfg.payout_channel_username || 'starbxpayouts').replace(/^@/, '');
          const [planRes, refRes, wdCountRes] = await Promise.all([
            pool.query("SELECT p.name FROM user_boost_plans ubp JOIN boost_plans_catalog p ON p.key = ubp.plan_key WHERE ubp.telegram_id = $1 AND ubp.status = 'active' AND ubp.expires_at > NOW() ORDER BY ubp.expires_at DESC LIMIT 1", [tid]),
            pool.query('SELECT COUNT(*)::int AS cnt FROM users WHERE referred_by = $1 AND is_verified = TRUE', [tid]),
            pool.query("SELECT COUNT(*)::int AS cnt FROM withdrawals WHERE telegram_id = $1 AND status = 'paid'", [tid]),
          ]);
          const uname = req.tgUser?.username ? `@${req.tgUser.username}` : `<code>${String(tid).slice(0, 3)}***${String(tid).slice(-2)}</code>`;
          const tier = planRes.rows[0]?.name || 'Free';
          const validRefs = Number(refRes.rows[0]?.cnt || 0);
          const payoutNum = Number(wdCountRes.rows[0]?.cnt || 1);
          const maskedWallet = `${String(wallet).slice(0, 8)}...${String(wallet).slice(-6)}`;
          const paidTime = new Date().toLocaleString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false,
          }) + ' UTC';
          const botUsername = (cfg.bot_username || 'starboxnftbot').replace(/^@/, '');
          const text =
            `💎 <b>${gramOut.toFixed(4)} TON PAID ON TON</b> ✅\n` +
            `━━━━━━━━━━━━━━━━━━\n` +
            `👤 <b>User:</b> ${uname}\n` +
            `🏷 <b>Tier:</b> ${tier}\n` +
            `👥 <b>Valid Refs:</b> ${validRefs}\n` +
            `📊 <b>TON Payout:</b> #${payoutNum}${payoutNum === 1 ? ' (First TON Payout)' : ''}\n` +
            `🏦 <b>Wallet:</b> <code>${maskedWallet}</code>\n` +
            `🕒 <b>Time:</b> ${paidTime}\n` +
            `🔗 <a href="${tonviewerWalletUrl}">Verify on Tonviewer →</a>`;
          const buttons = [
            { text: 'Open @' + botUsername, url: `https://t.me/${botUsername}?start=payout` },
            { text: '🔗 View Transaction', url: tonviewerWalletUrl },
          ];
          const fs = require('fs');
          const imgPath = path.join(__dirname, 'public/payout-card.jpg');
          let photoJson = { ok: false };
          if (fs.existsSync(imgPath)) {
            const form = new FormData();
            form.append('chat_id', `@${payoutCh}`);
            form.append('photo', new Blob([fs.readFileSync(imgPath)], { type: 'image/jpeg' }), 'payout-card.jpg');
            form.append('caption', text);
            form.append('parse_mode', 'HTML');
            form.append('reply_markup', JSON.stringify({ inline_keyboard: [buttons] }));
            const photoRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, { method: 'POST', body: form });
            photoJson = await photoRes.json().catch(() => ({}));
          }
          if (!photoJson.ok) {
            await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: `@${payoutCh}`, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: [buttons] } }),
            });
          }
        } catch (e) {
          console.warn('Auto-payout channel post failed:', e.message);
        }
      })();
    }

    const data = await buildBootstrapPayload(tid);
    res.json({
      ok: true,
      auto_approved: isAutoApproved,
      amount_stbx: amountStbx,
      amount_gram: gramOut,
      withdrawal: wd.rows[0],
      message: isAutoApproved ? 'Instant payout approved!' : 'Auto-paid within 30 mins',
      data,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, message: err.message });
  } finally {
    client.release();
  }
});

async function fetchIncomingTonTransfers(wallet) {
  const results = [];

  // Provider 1: TonAPI
  try {
    const headers = process.env.TONAPI_KEY
      ? { Authorization: `Bearer ${process.env.TONAPI_KEY}` }
      : {};
    const tonApiUrl = `https://tonapi.io/v2/blockchain/accounts/${encodeURIComponent(wallet)}/transactions?limit=40`;
    const r1 = await fetch(tonApiUrl, { headers, signal: AbortSignal.timeout(8000) });
    if (r1.ok) {
      const json = await r1.json();
      const txs = Array.isArray(json?.transactions) ? json.transactions : [];
      for (const tx of txs) {
        const inMsg = tx?.in_msg;
        if (!inMsg || !tx?.hash) continue;
        const valueNano = BigInt(inMsg.value || '0');
        if (valueNano <= 0n) continue;
        results.push({
          hash: String(tx.hash),
          amountTon: Number(valueNano) / 1e9,
          memo: String(inMsg?.decoded_body?.text || inMsg?.message || '').trim(),
        });
      }
      return { ok: true, transfers: results, provider: 'tonapi' };
    }
  } catch (e) {
    console.warn('[CheckDeposit] TonAPI failed:', e.message);
  }

  // Provider 2 fallback: TonCenter v2
  try {
    const tcUrl = `https://toncenter.com/api/v2/getTransactions?address=${encodeURIComponent(wallet)}&limit=40`;
    const r2 = await fetch(tcUrl, { signal: AbortSignal.timeout(8000) });
    if (r2.ok) {
      const json = await r2.json();
      const txs = Array.isArray(json?.result) ? json.result : [];
      for (const tx of txs) {
        const inMsg = tx?.in_msg;
        const hash = tx?.transaction_id?.hash;
        if (!inMsg || !hash) continue;
        const valueNano = BigInt(inMsg.value || '0');
        if (valueNano <= 0n) continue;
        const memo = String(inMsg.message || '').trim();
        results.push({
          hash: String(hash),
          amountTon: Number(valueNano) / 1e9,
          memo,
        });
      }
      return { ok: true, transfers: results, provider: 'toncenter' };
    }
  } catch (e) {
    console.warn('[CheckDeposit] TonCenter failed:', e.message);
  }

  return { ok: false, transfers: [], provider: 'none' };
}

/**
 * POST /api/check-deposit
 * Checks recent incoming TON transactions to OFFICIAL_WALLET (TonAPI -> TonCenter fallback)
 * matching memo: DEP_<tid>, VERIFY_<tid>, or PLAN_<planKey>_<tid>.
 * Prevents double-crediting with ton_deposits.tx_hash PRIMARY KEY.
 */
app.post('/api/check-deposit', requireTelegramUser, async (req, res) => {
  const tid = req.tgUser.telegram_id;
  const purpose = String(req.body?.purpose || 'deposit'); // 'deposit' | 'verify' | 'plan'
  const planKey = String(req.body?.plan_key || '').trim();
  const cfg = getConfig();
  const expectedMemos =
    purpose === 'plan' && planKey
      ? [`STARBOX_PLAN_${planKey}_${tid}`, `PLAN_${planKey}_${tid}`]
      : purpose === 'verify'
        ? [`STARBOX_VERIFY_${tid}`, `VERIFY_${tid}`]
        : [`STARBOX_DEP_${tid}`, `DEP_${tid}`];

  try {
    const chain = await fetchIncomingTonTransfers(cfg.official_wallet);
    if (!chain.ok) {
      return res.json({
        ok: false,
        verified: false,
        message: 'Payment not received yet. Please try again in a few seconds.',
      });
    }

    // Find matching incoming transfer
    let matchedTx = null;
    for (const tx of chain.transfers) {
      if (
        expectedMemos.includes(tx.memo) ||
        (purpose === 'verify' && (tx.memo === `STARBOX_DEP_${tid}` || tx.memo === `DEP_${tid}`) && tx.amountTon >= 0.029)
      ) {
        matchedTx = tx;
        break;
      }
    }

    if (!matchedTx) {
      return res.json({
        ok: false,
        verified: false,
        expected_memo: expectedMemo,
        message: `Payment not received yet! Send the exact amount with memo "${expectedMemo}" and wait 15–30s before tapping Verify.`,
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const u = await ensureUser(client, req.tgUser);
      const dup = await client.query(
        `INSERT INTO ton_deposits (tx_hash, telegram_id, amount_ton, memo, purpose)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (tx_hash) DO NOTHING
         RETURNING tx_hash`,
        [matchedTx.hash, tid, matchedTx.amountTon, matchedTx.memo, purpose]
      );

      if (dup.rows.length === 0) {
        await client.query('COMMIT');
        const data = await buildBootstrapPayload(tid);
        return res.json({
          ok: true,
          verified: true,
          already_processed: true,
          amount_ton: matchedTx.amountTon,
          message: 'This deposit was already verified and credited!',
          data,
        });
      }

      if (purpose === 'verify' || matchedTx.amountTon >= cfg.verify_ton_amount - 0.002) {
        if (!u.is_verified) {
          await client.query(`UPDATE users SET is_verified = TRUE WHERE telegram_id = $1`, [tid]);
          await client.query(
            `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Wallet Verified (0.05 TON)','verify',0)`,
            [tid]
          );
          if (u.referred_by && !u.referral_bonus_paid) {
            const payRes = await client.query(
              `UPDATE users SET referral_bonus_paid = TRUE WHERE telegram_id = $1 AND referral_bonus_paid = FALSE RETURNING referred_by`,
              [tid]
            );
            if (payRes.rows.length > 0 && payRes.rows[0].referred_by) {
              const refTid = payRes.rows[0].referred_by;
              await client.query(`UPDATE users SET stbx_balance = stbx_balance + 5 WHERE telegram_id = $1`, [refTid]);
              await client.query(
                `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Referral Verified Bonus','referral',5)`,
                [refTid]
              );
            }
          }
        }
      }

      await client.query(
        `UPDATE users SET deposited_gram_balance = COALESCE(deposited_gram_balance, 0) + $2 WHERE telegram_id = $1`,
        [tid, matchedTx.amountTon]
      );
      await client.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_gram) VALUES ($1,$2,'convert',$3)`,
        [tid, `Deposit Confirmed (${matchedTx.memo})`, matchedTx.amountTon]
      );
      await client.query('COMMIT');

      // Notify Admin Telegram ID about new deposit
      const adminTgId = process.env.ADMIN_TELEGRAM_ID || cfg.admin_telegram_id;
      if (adminTgId && process.env.TELEGRAM_BOT_TOKEN) {
        const uname = req.tgUser?.username ? `@${req.tgUser.username}` : (req.tgUser?.first_name || 'User');
        const depMsg =
          `💰 <b>NEW TON DEPOSIT</b>\n\n` +
          `👤 <b>User:</b> ${uname} (<code>${tid}</code>)\n` +
          `💎 <b>Amount:</b> <b>${matchedTx.amountTon.toFixed(4)} TON</b>\n` +
          `📌 <b>Purpose:</b> ${purpose}\n` +
          `🔗 <b>TX:</b> <a href="https://tonviewer.com/transaction/${encodeURIComponent(matchedTx.hash)}">View on Tonviewer</a>`;
        fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: adminTgId,
            text: depMsg,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        }).catch((e) => console.warn('Admin deposit notify failed:', e.message));
      }

      const data = await buildBootstrapPayload(tid);
      return res.json({
        ok: true,
        verified: true,
        tx_hash: matchedTx.hash,
        amount_ton: matchedTx.amountTon,
        message: `Verified! +${matchedTx.amountTon.toFixed(4)} GRAM confirmed on-chain.`,
        data,
      });
    } catch (dbErr) {
      await client.query('ROLLBACK');
      throw dbErr;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('[CheckDeposit] error:', err.message);
    return res.status(500).json({ ok: false, message: 'Could not verify deposit right now. Please try again.' });
  }
});

app.use('/api/boost-plans', requireTelegramUser, boostPlansRouter);

async function bootstrap() {
  if (process.env.DATABASE_URL) {
    await initDatabase();
    await initBoostPlanTables();
    console.log('[DB] STARBOX PostgreSQL schema ready.');
  }
  startBot();
  app.listen(PORT, () => console.log(`[Server] STARBOX API listening on port ${PORT}`));
}

bootstrap();
