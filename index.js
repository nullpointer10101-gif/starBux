require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool, initDatabase, CHECKIN_DAYS } = require('./db');
const { startBot } = require('./bot');
const { router: boostPlansRouter, initBoostPlanTables } = require('./routes/boostPlans');

const app = express();
const PORT = process.env.PORT || 4100;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'STARBOX STBX API', ts: new Date().toISOString() });
});

app.get('/api/config', (req, res) => {
  res.json({
    bot_username: 'starboxnftbot',
    bot_url: 'https://t.me/starboxnftbot',
    stbx_usd_price: Number(process.env.STBX_USD_PRICE || 0.002),
    ton_usd_price: Number(process.env.TON_USD_PRICE || 3.20),
    verify_ton_amount: Number(process.env.VERIFY_TON_AMOUNT || 0.05),
    official_wallet: process.env.OFFICIAL_WALLET || 'UQA8f9SLFDfZy3-MbKJrA7cyDX_lea8E4aAm425WKkPVerc6',
    checkin_days: CHECKIN_DAYS,
  });
});

// Safe DB-backed routes activate automatically once DATABASE_URL is provided
app.use('/api/*', (req, res, next) => {
  if (!process.env.DATABASE_URL && req.path !== '/health' && req.path !== '/config') {
    return res.status(503).json({ error: 'DATABASE_URL not configured yet (running preview mode).' });
  }
  next();
});

app.use('/api/boost-plans', boostPlansRouter);

app.post('/api/checkin', async (req, res) => {
  const tid = String(req.headers['x-telegram-id'] || req.body?.telegram_id || '');
  if (!tid) return res.status(401).json({ error: 'Missing telegram_id' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const uRes = await client.query('SELECT * FROM users WHERE telegram_id = $1 FOR UPDATE', [tid]);
    if (uRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found' });
    }
    const u = uRes.rows[0];
    const today = new Date().toISOString().slice(0, 10);
    const last = u.last_checkin_date ? new Date(u.last_checkin_date).toISOString().slice(0, 10) : null;
    if (last === today) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Already claimed today' });
    }
    const dayInfo = CHECKIN_DAYS.find((d) => d.day === u.streak_day) || CHECKIN_DAYS[0];
    const nextDay = u.streak_day >= 7 ? 1 : u.streak_day + 1;
    await client.query(
      `UPDATE users SET stbx_balance = stbx_balance + $2, streak_day = $3, last_checkin_date = CURRENT_DATE WHERE telegram_id = $1`,
      [tid, dayInfo.reward, nextDay]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'checkin',$3)`,
      [tid, `Daily Check-In · Day ${dayInfo.day}`, dayInfo.reward]
    );
    await client.query('COMMIT');
    res.json({ ok: true, reward: dayInfo.reward });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

/**
 * POST /api/verify-wallet
 * Marks user verified (after one-time 0.05 TON deposit) and credits +5 STBX to referrer ONCE.
 */
app.post('/api/verify-wallet', async (req, res) => {
  const tid = String(req.headers['x-telegram-id'] || req.body?.telegram_id || '');
  if (!tid) return res.status(401).json({ error: 'Missing telegram_id' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const uRes = await client.query('SELECT * FROM users WHERE telegram_id = $1 FOR UPDATE', [tid]);
    if (uRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found' });
    }
    const u = uRes.rows[0];
    if (!u.is_verified) {
      await client.query(`UPDATE users SET is_verified = TRUE WHERE telegram_id = $1`, [tid]);
      await client.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Wallet Verified (0.05 TON)','verify',0)`,
        [tid]
      );
      if (u.referred_by && !u.referral_bonus_paid) {
        await client.query(`UPDATE users SET stbx_balance = stbx_balance + 5 WHERE telegram_id = $1`, [u.referred_by]);
        await client.query(`UPDATE users SET referral_bonus_paid = TRUE WHERE telegram_id = $1`, [tid]);
        await client.query(
          `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,'Referral Verified Bonus','referral',5)`,
          [u.referred_by]
        );
      }
    }
    await client.query('COMMIT');
    res.json({ ok: true, referral_bonus_stbx: 5 });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.post('/api/withdraw', async (req, res) => {
  const tid = String(req.headers['x-telegram-id'] || req.body?.telegram_id || '');
  const amountStbx = Number(req.body?.amount_stbx ?? req.body?.amount ?? 0);
  const wallet = String(req.body?.wallet || '').trim();
  const MIN_STBX = 15;
  if (!tid) return res.status(401).json({ error: 'Missing telegram_id' });
  if (amountStbx < MIN_STBX) return res.status(400).json({ error: `Minimum withdrawal is ${MIN_STBX} STBX` });
  if (!wallet || (!wallet.startsWith('UQ') && !wallet.startsWith('EQ')) || wallet.length < 18) {
    return res.status(400).json({ error: 'Enter a valid TON wallet address' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const uRes = await client.query('SELECT * FROM users WHERE telegram_id = $1 FOR UPDATE', [tid]);
    const u = uRes.rows[0];
    if (!u || !u.is_verified) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Complete one-time 0.05 TON wallet verification first.' });
    }
    if (Number(u.stbx_balance) < amountStbx) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient STBX balance' });
    }
    const stbxUsd = Number(process.env.STBX_USD_PRICE || 0.002);
    const tonUsd = Number(process.env.TON_USD_PRICE || 3.20);
    const gramOut = Number(((amountStbx * stbxUsd) / tonUsd).toFixed(6));
    await client.query(`UPDATE users SET stbx_balance = stbx_balance - $2, wallet_address = $3 WHERE telegram_id = $1`, [tid, amountStbx, wallet]);
    const wd = await client.query(
      `INSERT INTO withdrawals (telegram_id, amount_gram, wallet_address) VALUES ($1,$2,$3) RETURNING *`,
      [tid, gramOut, wallet]
    );
    await client.query('COMMIT');
    res.json({ ok: true, amount_stbx: amountStbx, amount_gram: gramOut, withdrawal: wd.rows[0], message: 'Auto-paid within 30 mins' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

async function bootstrap() {
  if (process.env.DATABASE_URL) {
    await initDatabase();
    await initBoostPlanTables();
    console.log('[DB] STARBOX PostgreSQL schema ready.');
  } else {
    console.log('[DB] Running in preview mode (set DATABASE_URL in .env to enable live DB persistence).');
  }
  startBot();
  app.listen(PORT, () => console.log(`[Server] STARBOX API listening on port ${PORT}`));
}

bootstrap();
