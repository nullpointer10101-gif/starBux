const express = require('express');
const router = express.Router();
const { pool, getDynamicState } = require('../db');

const BOOST_PLANS = [
  { key: 'starter_05', name: 'Starter Plan', price_gram: 0.5, validity_days: 5, daily_stbx: 108, image: '/plans/starter.jpg', grad: 'grad-emerald', lip: '#065F46', btn_color: '#12A150', badge: '5 DAYS', coming_soon: false, sort_order: 1 },
  { key: 'pro_1', name: 'Pro Plan', price_gram: 1, validity_days: 10, daily_stbx: 110, image: '/plans/pro.jpg', grad: 'grad-blue', lip: '#1E3A8A', btn_color: '#1D4ED8', badge: 'POPULAR', coming_soon: false, sort_order: 2 },
  { key: 'ultra_3', name: 'Ultra Plan', price_gram: 3, validity_days: 15, daily_stbx: 230, image: '/plans/ultra.jpg', grad: 'grad-pink', lip: '#831843', btn_color: '#C0267D', badge: 'BEST VALUE', coming_soon: false, sort_order: 3 },
  { key: 'apex_5', name: 'Apex Plan', price_gram: 5, validity_days: 20, daily_stbx: 300, image: '/plans/apex.jpg', grad: 'grad-gold', lip: '#B45309', btn_color: '#D97706', badge: 'MAX DAILY', coming_soon: false, sort_order: 4 },
  { key: 'elite_soon', name: 'Elite Plan', price_gram: 0, validity_days: 30, daily_stbx: 0, image: '/plans/elite.jpg', grad: 'grad-violet', lip: '#4C1D95', btn_color: '#6D28D9', badge: 'COMING SOON', coming_soon: true, sort_order: 5 },
];

// Telegram initData (verified by requireTelegramUser) is the source of truth for
// identity. Header/body fallbacks are only kept for backwards compatibility.
function resolveTelegramId(req) {
  return String(
    req.tgUser?.telegram_id ||
    req.headers['x-telegram-id'] ||
    req.query?.telegram_id ||
    req.body?.telegram_id ||
    ''
  );
}

async function getActiveCatalog() {
  try {
    const state = await getDynamicState();
    if (Array.isArray(state.plans) && state.plans.length > 0) return state.plans;
  } catch {}
  return BOOST_PLANS;
}

async function initBoostPlanTables() {
  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS deposited_gram_balance NUMERIC(14,6) DEFAULT 0;

    CREATE TABLE IF NOT EXISTS user_boost_plans (
      id SERIAL PRIMARY KEY,
      telegram_id TEXT NOT NULL REFERENCES users(telegram_id),
      plan_key TEXT NOT NULL,
      price_gram NUMERIC(14,6) NOT NULL,
      daily_stbx NUMERIC(12,2) NOT NULL,
      validity_days INT NOT NULL,
      claims_done INT DEFAULT 0,
      last_claim_at TIMESTAMPTZ,
      started_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      status TEXT DEFAULT 'active' -- active | expired
    );
  `);
}

/**
 * GET /api/boost-plans
 */
router.get('/', async (req, res) => {
  const tid = resolveTelegramId(req);
  try {
    // Auto-expire this user's finished plans so they can cleanly purchase them again
    if (tid) {
      await pool.query(
        `UPDATE user_boost_plans
         SET status = 'expired'
         WHERE telegram_id = $1 AND status = 'active'
           AND (expires_at <= NOW() OR claims_done >= validity_days)`,
        [tid]
      );
    }
    let activePlans = [];
    let depositedGram = 0;
    if (tid) {
      const pRes = await pool.query(
        `SELECT * FROM user_boost_plans WHERE telegram_id = $1 AND status = 'active' ORDER BY id DESC`,
        [tid]
      );
      activePlans = pRes.rows;
      const uRes = await pool.query(`SELECT deposited_gram_balance FROM users WHERE telegram_id = $1`, [tid]);
      depositedGram = Number(uRes.rows[0]?.deposited_gram_balance || 0);
    }
    const catalog = await getActiveCatalog();
    res.json({ plans: catalog, active_plans: activePlans, deposited_gram_balance: depositedGram });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/boost-plans/buy
 * STRICTLY uses external-wallet deposited_gram_balance ONLY (never free in-game balance).
 * STRICTLY blocks re-purchase while same plan is still active.
 */
router.post('/buy', async (req, res) => {
  const tid = resolveTelegramId(req);
  const catalog = await getActiveCatalog();
  const plan = catalog.find((p) => p.key === req.body?.plan_key && !p.coming_soon);
  if (!tid || !plan) return res.status(400).json({ error: 'Invalid user or plan' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const uRes = await client.query(`SELECT * FROM users WHERE telegram_id = $1 FOR UPDATE`, [tid]);
    if (uRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found' });
    }
    const u = uRes.rows[0];

    // Expire old plans first
    await client.query(
      `UPDATE user_boost_plans SET status = 'expired'
       WHERE telegram_id = $1 AND status = 'active' AND (expires_at <= NOW() OR claims_done >= validity_days)`,
      [tid]
    );

    // Block duplicate purchase while active
    const dup = await client.query(
      `SELECT id FROM user_boost_plans WHERE telegram_id = $1 AND plan_key = $2 AND status = 'active' LIMIT 1`,
      [tid, plan.key]
    );
    if (dup.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `${plan.name} is already active! Re-purchase unlocks after validity expires.` });
    }

    // Strict external-wallet deposit check
    if (Number(u.deposited_gram_balance || 0) < plan.price_gram) {
      await client.query('ROLLBACK');
      return res.status(402).json({
        error: `Deposit ${plan.price_gram} GRAM from your external wallet first (in-game balance cannot buy plans).`,
        requires_deposit: true,
        required_gram: plan.price_gram,
      });
    }

    await client.query(
      `UPDATE users SET deposited_gram_balance = deposited_gram_balance - $2 WHERE telegram_id = $1`,
      [tid, plan.price_gram]
    );

    const ins = await client.query(
      `INSERT INTO user_boost_plans (telegram_id, plan_key, price_gram, daily_stbx, validity_days, expires_at)
       VALUES ($1,$2,$3,$4,$5, NOW() + ($5::int * INTERVAL '1 day'))
       RETURNING *`,
      [tid, plan.key, plan.price_gram, plan.daily_stbx, plan.validity_days]
    );

    await client.query('COMMIT');
    res.json({ ok: true, plan: ins.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

/**
 * POST /api/boost-plans/claim
 * Strict 24-hour cooldown & validity cap (zero unlimited claiming).
 */
router.post('/claim', async (req, res) => {
  const tid = resolveTelegramId(req);
  const planKey = String(req.body?.plan_key || '');
  if (!tid || !planKey) return res.status(400).json({ error: 'Invalid request' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pRes = await client.query(
      `SELECT * FROM user_boost_plans
       WHERE telegram_id = $1 AND plan_key = $2 AND status = 'active'
       FOR UPDATE`,
      [tid, planKey]
    );
    if (pRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'No active plan found' });
    }
    const p = pRes.rows[0];
    if (new Date(p.expires_at).getTime() <= Date.now() || Number(p.claims_done) >= Number(p.validity_days)) {
      await client.query(`UPDATE user_boost_plans SET status = 'expired' WHERE id = $1`, [p.id]);
      await client.query('COMMIT');
      return res.status(400).json({ error: 'Plan validity expired! You can now purchase it again.' });
    }
    if (p.last_claim_at && Date.now() - new Date(p.last_claim_at).getTime() < 86400000) {
      await client.query('ROLLBACK');
      return res.status(429).json({ error: 'Daily claim already used! Wait 24h from last claim.' });
    }

    const nextClaims = Number(p.claims_done) + 1;
    const expiredNow = nextClaims >= Number(p.validity_days);
    await client.query(
      `UPDATE user_boost_plans
       SET last_claim_at = NOW(),
           claims_done = $2,
           status = $3
       WHERE id = $1`,
      [p.id, nextClaims, expiredNow ? 'expired' : 'active']
    );
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance + $2 WHERE telegram_id = $1`,
      [tid, Number(p.daily_stbx)]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx)
       VALUES ($1,$2,'task',$3)`,
      [tid, `Boost Plan Claim (${planKey})`, Number(p.daily_stbx)]
    );
    await client.query('COMMIT');
    res.json({ ok: true, claimed_stbx: Number(p.daily_stbx), claims_done: nextClaims, expired: expiredNow });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = { router, initBoostPlanTables, BOOST_PLANS };
