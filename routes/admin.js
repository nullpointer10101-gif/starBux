const express = require('express');
const router = express.Router();
const { pool, getDynamicState, invalidateDynamicCache } = require('../db');
const { getAdminSecret, safeEqual, signAdminToken, requireAdmin } = require('../utils/adminAuth');
const { sendAutoTonPayout } = require('../utils/tonPayout');

// Public login endpoint (Browser Web Admin — NO Telegram required)
router.post('/login', (req, res) => {
  const configured = getAdminSecret();
  if (!configured) {
    return res.status(503).json({
      ok: false,
      error: 'ADMIN_PASSWORD is not set in server environment variables. Add ADMIN_PASSWORD in Render and redeploy.',
    });
  }
  const password = String(req.body?.password || '');
  const username = String(req.body?.username || 'admin').trim() || 'admin';
  if (!password || !safeEqual(password, configured)) {
    return res.status(401).json({ ok: false, error: 'Invalid admin password.' });
  }
  const token = signAdminToken(username);
  return res.json({ ok: true, token, username });
});

// Protect every route below
router.use(requireAdmin);

router.get('/me', (req, res) => {
  res.json({ ok: true, username: req.admin.u || 'admin' });
});

// 1. OVERVIEW STATS
router.get('/stats', async (req, res) => {
  try {
    const [
      usersAgg,
      plansAgg,
      wdAgg,
      depAgg,
      adsAgg,
      gamesAgg,
      recentAct,
      recentUsers,
      dailyRegs,
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_users,
          COUNT(*) FILTER (WHERE is_verified = TRUE)::int AS verified_users,
          COUNT(*) FILTER (WHERE is_banned = TRUE)::int AS banned_users,
          COUNT(*) FILTER (WHERE has_game_pass = TRUE)::int AS vip_users,
          COALESCE(SUM(stbx_balance), 0)::float AS total_stbx,
          COALESCE(SUM(gram_balance), 0)::float AS total_gram,
          COALESCE(SUM(deposited_gram_balance), 0)::float AS total_deposited_gram,
          COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE)::int AS new_today
        FROM users
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'active' AND expires_at > NOW())::int AS active_plans,
          COUNT(*)::int AS total_plans_sold,
          COALESCE(SUM(price_gram), 0)::float AS plans_revenue_ton
        FROM user_boost_plans
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count,
          COALESCE(SUM(amount_gram) FILTER (WHERE status = 'pending'), 0)::float AS pending_gram,
          COUNT(*) FILTER (WHERE status = 'paid')::int AS paid_count,
          COALESCE(SUM(amount_gram) FILTER (WHERE status = 'paid'), 0)::float AS paid_gram,
          COALESCE(SUM(amount_gram) FILTER (WHERE status = 'paid' AND processed_at >= CURRENT_DATE), 0)::float AS paid_today_gram,
          COALESCE(SUM(amount_gram) FILTER (WHERE status = 'paid' AND processed_at >= CURRENT_DATE - INTERVAL '1 day' AND processed_at < CURRENT_DATE), 0)::float AS paid_yesterday_gram
        FROM withdrawals
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS deposit_count,
          COALESCE(SUM(amount_ton), 0)::float AS deposit_ton_total,
          COALESCE(SUM(amount_ton) FILTER (WHERE created_at >= CURRENT_DATE), 0)::float AS deposit_today_ton
        FROM ton_deposits
      `),
      pool.query(`
        SELECT
          COALESCE(SUM(ads_1_today + ads_2_today) FILTER (WHERE last_ad_date = CURRENT_DATE), 0)::int AS ads_today
        FROM users
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE run_date = CURRENT_DATE)::int AS games_today,
          COALESCE(SUM(reward_stbx) FILTER (WHERE run_date = CURRENT_DATE), 0)::float AS game_stbx_today
        FROM game_runs
      `),
      pool.query(`
        SELECT a.id, a.telegram_id, u.username, a.title, a.type, a.delta_stbx, a.delta_gram, a.created_at
        FROM activity_log a
        LEFT JOIN users u ON u.telegram_id = a.telegram_id
        ORDER BY a.id DESC LIMIT 20
      `),
      pool.query(`
        SELECT telegram_id, username, first_name, stbx_balance, is_verified, created_at
        FROM users ORDER BY created_at DESC LIMIT 8
      `),
      pool.query(`
        SELECT TO_CHAR(d, 'MM-DD') AS day, COUNT(u.telegram_id)::int AS count
        FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, '1 day') d
        LEFT JOIN users u ON DATE(u.created_at) = DATE(d)
        GROUP BY d ORDER BY d ASC
      `),
    ]);

    const fetchTonBal = async (addr) => {
      try {
        const headers = process.env.TONAPI_KEY ? { Authorization: `Bearer ${process.env.TONAPI_KEY}` } : {};
        const r = await fetch(`https://tonapi.io/v2/accounts/${encodeURIComponent(addr)}`, { headers, signal: AbortSignal.timeout(3000) });
        if (r.ok) {
          const j = await r.json();
          if (j && j.balance !== undefined) return Number(j.balance) / 1e9;
        }
      } catch { }
      try {
        const keyParam = process.env.TONCENTER_API_KEY ? `&api_key=${encodeURIComponent(process.env.TONCENTER_API_KEY)}` : '';
        const r2 = await fetch(`https://toncenter.com/api/v2/getAddressBalance?address=${encodeURIComponent(addr)}${keyParam}`, { signal: AbortSignal.timeout(3000) });
        if (r2.ok) {
          const j2 = await r2.json();
          if (j2 && j2.ok && j2.result !== undefined) return Number(j2.result) / 1e9;
        }
      } catch { }
      return null;
    };
    const officialAddr = process.env.OFFICIAL_WALLET || 'UQA8f9SLFDfZy3-MbKJrA7cyDX_lea8E4aAm425WKkPVerc6';
    const hotAddr = 'UQCk-kVlqgwfppQD4zE3dx-GsFAXM_ypOAu4a-mwGo3pxUzs';
    const [officialTon, hotTon] = await Promise.all([fetchTonBal(officialAddr), fetchTonBal(hotAddr)]);

    res.json({
      ok: true,
      treasury: {
        official_wallet: officialAddr,
        official_ton: officialTon,
        hot_wallet: hotAddr,
        hot_ton: hotTon,
      },
      users: usersAgg.rows[0],
      plans: plansAgg.rows[0],
      withdrawals: wdAgg.rows[0],
      deposits: depAgg.rows[0],
      today: {
        ads_today: adsAgg.rows[0].ads_today,
        games_today: gamesAgg.rows[0].games_today,
        game_stbx_today: gamesAgg.rows[0].game_stbx_today,
      },
      recent_activity: recentAct.rows,
      recent_users: recentUsers.rows,
      daily_registrations: dailyRegs.rows,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. USERS MANAGEMENT
router.get('/users', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = String(req.query.filter || 'all');
  const limit = Math.min(200, Math.max(10, Number(req.query.limit || 50)));
  const offset = Math.max(0, Number(req.query.offset || 0));

  const clauses = [];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    clauses.push(`(telegram_id ILIKE $${params.length} OR COALESCE(username,'') ILIKE $${params.length} OR COALESCE(first_name,'') ILIKE $${params.length})`);
  }
  if (filter === 'verified') clauses.push('is_verified = TRUE');
  if (filter === 'unverified') clauses.push('is_verified = FALSE');
  if (filter === 'banned') clauses.push('is_banned = TRUE');
  if (filter === 'vip') clauses.push('has_game_pass = TRUE');

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  try {
    const [rowsRes, cntRes] = await Promise.all([
      pool.query(
        `SELECT u.*,
          (SELECT COUNT(*)::int FROM users r WHERE r.referred_by = u.telegram_id) AS ref_count
         FROM users u ${where}
         ORDER BY u.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      pool.query(`SELECT COUNT(*)::int AS cnt FROM users ${where}`, params),
    ]);
    res.json({ ok: true, users: rowsRes.rows, total: cntRes.rows[0].cnt });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/users/:tid', async (req, res) => {
  const tid = String(req.params.tid);
  try {
    const [uRes, refsRes, actRes, wdRes, depRes, plansRes] = await Promise.all([
      pool.query('SELECT * FROM users WHERE telegram_id = $1', [tid]),
      pool.query('SELECT telegram_id, username, first_name, is_verified, referral_bonus_paid, created_at FROM users WHERE referred_by = $1 ORDER BY created_at DESC LIMIT 50', [tid]),
      pool.query('SELECT * FROM activity_log WHERE telegram_id = $1 ORDER BY id DESC LIMIT 40', [tid]),
      pool.query('SELECT * FROM withdrawals WHERE telegram_id = $1 ORDER BY id DESC LIMIT 20', [tid]),
      pool.query('SELECT * FROM ton_deposits WHERE telegram_id = $1 ORDER BY created_at DESC LIMIT 20', [tid]),
      pool.query('SELECT * FROM user_boost_plans WHERE telegram_id = $1 ORDER BY id DESC LIMIT 20', [tid]),
    ]);
    if (uRes.rows.length === 0) return res.status(404).json({ ok: false, error: 'User not found' });
    res.json({
      ok: true,
      user: uRes.rows[0],
      referrals: refsRes.rows,
      activity: actRes.rows,
      withdrawals: wdRes.rows,
      deposits: depRes.rows,
      plans: plansRes.rows,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/users/:tid', async (req, res) => {
  const tid = String(req.params.tid);
  const { is_verified, has_game_pass, is_banned, ban_reason, wallet_address } = req.body || {};
  const sets = [];
  const params = [tid];
  if (typeof is_verified === 'boolean') { params.push(is_verified); sets.push(`is_verified = $${params.length}`); }
  if (typeof has_game_pass === 'boolean') { params.push(has_game_pass); sets.push(`has_game_pass = $${params.length}`); }
  if (typeof is_banned === 'boolean') { params.push(is_banned); sets.push(`is_banned = $${params.length}`); }
  if (typeof ban_reason === 'string') { params.push(ban_reason); sets.push(`ban_reason = $${params.length}`); }
  if (typeof wallet_address === 'string') { params.push(wallet_address.trim()); sets.push(`wallet_address = $${params.length}`); }
  if (sets.length === 0) return res.status(400).json({ ok: false, error: 'No fields to update' });
  try {
    const upd = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE telegram_id = $1 RETURNING *`, params);
    if (upd.rows.length === 0) return res.status(404).json({ ok: false, error: 'User not found' });
    res.json({ ok: true, user: upd.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/users/:tid/adjust-balance', async (req, res) => {
  const tid = String(req.params.tid);
  const deltaStbx = Number(req.body?.delta_stbx || 0);
  const deltaGram = Number(req.body?.delta_gram || 0);
  const deltaDeposited = Number(req.body?.delta_deposited_gram || 0);
  const note = String(req.body?.note || 'Admin adjustment').trim();
  if (!Number.isFinite(deltaStbx) || !Number.isFinite(deltaGram) || !Number.isFinite(deltaDeposited)) {
    return res.status(400).json({ ok: false, error: 'Invalid numeric values' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const upd = await client.query(
      `UPDATE users
       SET stbx_balance = GREATEST(0, stbx_balance + $2),
           gram_balance = GREATEST(0, gram_balance + $3),
           deposited_gram_balance = GREATEST(0, COALESCE(deposited_gram_balance,0) + $4)
       WHERE telegram_id = $1
       RETURNING *`,
      [tid, deltaStbx, deltaGram, deltaDeposited]
    );
    if (upd.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'User not found' });
    }
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx, delta_gram)
       VALUES ($1,$2,'convert',$3,$4)`,
      [tid, `Admin: ${note}`, deltaStbx, deltaGram]
    );
    await client.query('COMMIT');
    res.json({ ok: true, user: upd.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

// 3. WITHDRAWALS
router.get('/withdrawals', async (req, res) => {
  const status = String(req.query.status || 'all');
  const where = status !== 'all' ? 'WHERE w.status = $1' : '';
  const params = status !== 'all' ? [status] : [];
  try {
    const r = await pool.query(
      `SELECT w.*, u.username, u.first_name, u.is_verified, u.created_at AS user_joined_at,
              (SELECT MAX(w2.requested_at) FROM withdrawals w2 WHERE w2.telegram_id = w.telegram_id AND w2.id < w.id) AS last_withdrawal_at
       FROM withdrawals w
       LEFT JOIN users u ON u.telegram_id = w.telegram_id
       ${where}
       ORDER BY CASE WHEN w.status = 'pending' THEN 0 ELSE 1 END, w.id DESC
       LIMIT 150`,
      params
    );
    res.json({ ok: true, withdrawals: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/withdrawals/:id/action', async (req, res) => {
  const id = Number(req.params.id);
  const action = String(req.body?.action || ''); // 'paid' | 'reject'
  let txHash = String(req.body?.tx_hash || '').trim();
  if (txHash.includes('/transaction/')) {
    txHash = txHash.split('/transaction/').pop().split(/[?#]/)[0].trim();
  }
  const note = String(req.body?.admin_note || '').trim();
  const postProof = req.body?.post_proof !== false;

  if (!id || !['paid', 'reject'].includes(action)) {
    return res.status(400).json({ ok: false, error: 'Invalid withdrawal action' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const wRes = await client.query('SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE', [id]);
    if (wRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Withdrawal not found' });
    }
    const w = wRes.rows[0];
    if (w.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({ ok: false, error: `Already marked ${w.status}` });
    }

    const newStatus = action === 'paid' ? 'paid' : 'rejected';
    await client.query(
      `UPDATE withdrawals SET status = $2, tx_hash = $3, admin_note = $4, processed_at = NOW() WHERE id = $1`,
      [id, newStatus, txHash || null, note]
    );

    if (action === 'reject') {
      // Refund STBX balance back to user atomically
      const state = await getDynamicState();
      const stbxPrice = Number(state.settings.stbx_usd_price || 0.002);
      const tonPrice = Number(state.settings.ton_usd_price || 3.20);
      const refundStbx = Number(w.amount_stbx) > 0
        ? Number(w.amount_stbx)
        : Math.round(((Number(w.amount_gram) * tonPrice) / stbxPrice) * 100) / 100;
      await client.query(`UPDATE users SET stbx_balance = stbx_balance + $2 WHERE telegram_id = $1`, [w.telegram_id, refundStbx]);
      await client.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'withdraw',$3)`,
        [w.telegram_id, `Withdrawal Rejected · Refunded${note ? ` (${note})` : ''}`, refundStbx]
      );
    } else {
      await client.query(
        `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'withdraw',0)`,
        [w.telegram_id, `Withdrawal Paid (${Number(w.amount_gram).toFixed(4)} TON)`,]
      );
    }

    await client.query('COMMIT');

    // Optional payout proof post to @starbxpayouts
    if (action === 'paid' && postProof && process.env.TELEGRAM_BOT_TOKEN) {
      try {
        const state = await getDynamicState();
        const payoutCh = (state.settings.payout_channel_username || 'starbxpayouts').replace(/^@/, '');
        const [uRes, planRes, refRes, wdCountRes] = await Promise.all([
          pool.query('SELECT username FROM users WHERE telegram_id = $1', [w.telegram_id]),
          pool.query("SELECT p.name FROM user_boost_plans ubp JOIN boost_plans_catalog p ON p.key = ubp.plan_key WHERE ubp.telegram_id = $1 AND ubp.status = 'active' AND ubp.expires_at > NOW() ORDER BY ubp.expires_at DESC LIMIT 1", [w.telegram_id]),
          pool.query('SELECT COUNT(*)::int AS cnt FROM users WHERE referred_by = $1 AND is_verified = TRUE', [w.telegram_id]),
          pool.query("SELECT COUNT(*)::int AS cnt FROM withdrawals WHERE telegram_id = $1 AND status = 'paid'", [w.telegram_id]),
        ]);
        const uname = uRes.rows[0]?.username ? `@${uRes.rows[0].username}` : `<code>${String(w.telegram_id).slice(0, 3)}***${String(w.telegram_id).slice(-2)}</code>`;
        const tier = planRes.rows[0]?.name || 'Free';
        const validRefs = Number(refRes.rows[0]?.cnt || 0);
        const payoutNum = Number(wdCountRes.rows[0]?.cnt || 1);
        const maskedWallet = `${String(w.wallet_address).slice(0, 8)}...${String(w.wallet_address).slice(-6)}`;
        const paidTime = new Date(w.processed_at || Date.now()).toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'UTC',
          hour12: false,
        }) + ' UTC';
        const txLine = txHash ? `\n🔗 <a href="https://tonviewer.com/transaction/${encodeURIComponent(txHash)}">Verify on Tonviewer →</a>` : '';
        const botUsername = (state.settings.bot_username || 'starboxnftbot').replace(/^@/, '');
        const text =
          `💎 <b>${Number(w.amount_gram).toFixed(4)} TON PAID ON TON</b> ✅\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>User:</b> ${uname}\n` +
          `🏷 <b>Tier:</b> ${tier}\n` +
          `👥 <b>Valid Refs:</b> ${validRefs}\n` +
          `📊 <b>TON Payout:</b> #${payoutNum}${payoutNum === 1 ? ' (First TON Payout)' : ''}\n` +
          `🏦 <b>Wallet:</b> <code>${maskedWallet}</code>\n` +
          `🕒 <b>Time:</b> ${paidTime}` +
          txLine;
        const buttons = [
          { text: 'Open @' + botUsername, url: `https://t.me/${botUsername}?start=payout` },
        ];
        if (txHash) {
          buttons.push({ text: 'Tonviewer TX', url: `https://tonviewer.com/transaction/${encodeURIComponent(txHash)}` });
        }
        const fs = require('fs');
        const path = require('path');
        const imgPath = path.join(__dirname, '../public/payout-card.jpg');
        let photoJson = { ok: false };
        if (fs.existsSync(imgPath)) {
          const form = new FormData();
          form.append('chat_id', `@${payoutCh}`);
          form.append('photo', new Blob([fs.readFileSync(imgPath)], { type: 'image/jpeg' }), 'payout-card.jpg');
          form.append('caption', text);
          form.append('parse_mode', 'HTML');
          form.append('reply_markup', JSON.stringify({ inline_keyboard: [buttons] }));
          const photoRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
            method: 'POST',
            body: form,
          });
          photoJson = await photoRes.json().catch(() => ({}));
        }
        if (!photoJson.ok) {
          await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: `@${payoutCh}`,
              text,
              parse_mode: 'HTML',
              disable_web_page_preview: true,
              reply_markup: { inline_keyboard: [buttons] },
            }),
          });
        }
      } catch (e) {
        console.warn('[Admin] Failed to post payout proof:', e.message);
      }
    }

    res.json({ ok: true, status: newStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

router.post('/withdrawals/:id/send-onchain', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'Invalid ID' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const wRes = await client.query('SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE', [id]);
    if (wRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Withdrawal not found' });
    }
    const w = wRes.rows[0];
    if (w.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({ ok: false, error: `Already marked ${w.status}` });
    }
    const tonRes = await sendAutoTonPayout(w.wallet_address, Number(w.amount_gram), '🎁 StarBox Payout');
    if (!tonRes.ok) {
      await client.query('ROLLBACK');
      return res.status(502).json({ ok: false, error: tonRes.error || 'On-chain transfer failed' });
    }
    await client.query(
      `UPDATE withdrawals SET status = 'paid', admin_note = 'Sent on-chain via Admin Panel', processed_at = NOW() WHERE id = $1`,
      [id]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_stbx) VALUES ($1,$2,'withdraw',0)`,
      [w.telegram_id, `Withdrawal Paid (${Number(w.amount_gram).toFixed(4)} TON)`]
    );
    await client.query('COMMIT');

    if (process.env.TELEGRAM_BOT_TOKEN) {
      const tonviewerUrl = `https://tonviewer.com/${encodeURIComponent(w.wallet_address)}`;
      fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: w.telegram_id,
          text:
            `✅ <b>Your Withdrawal Has Been Approved &amp; Sent On-Chain!</b>\n\n` +
            `💎 <b>Amount:</b> <b>${Number(w.amount_gram).toFixed(4)} TON</b>\n` +
            `👛 <b>Wallet:</b> <code>${w.wallet_address}</code>\n` +
            `🔗 <a href="${tonviewerUrl}">View Transaction on Tonviewer →</a>`,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      }).catch(() => {});

      // Post payout proof to @starbxpayouts
      try {
        const state = await getDynamicState();
        const payoutCh = (state.settings.payout_channel_username || 'starbxpayouts').replace(/^@/, '');
        const [uRes, planRes, refRes, wdCountRes] = await Promise.all([
          pool.query('SELECT username FROM users WHERE telegram_id = $1', [w.telegram_id]),
          pool.query("SELECT p.name FROM user_boost_plans ubp JOIN boost_plans_catalog p ON p.key = ubp.plan_key WHERE ubp.telegram_id = $1 AND ubp.status = 'active' AND ubp.expires_at > NOW() ORDER BY ubp.expires_at DESC LIMIT 1", [w.telegram_id]),
          pool.query('SELECT COUNT(*)::int AS cnt FROM users WHERE referred_by = $1 AND is_verified = TRUE', [w.telegram_id]),
          pool.query("SELECT COUNT(*)::int AS cnt FROM withdrawals WHERE telegram_id = $1 AND status = 'paid'", [w.telegram_id]),
        ]);
        const uname = uRes.rows[0]?.username ? `@${uRes.rows[0].username}` : `<code>${String(w.telegram_id).slice(0, 3)}***${String(w.telegram_id).slice(-2)}</code>`;
        const tier = planRes.rows[0]?.name || 'Free';
        const validRefs = Number(refRes.rows[0]?.cnt || 0);
        const payoutNum = Number(wdCountRes.rows[0]?.cnt || 1);
        const maskedWallet = `${String(w.wallet_address).slice(0, 8)}...${String(w.wallet_address).slice(-6)}`;
        const paidTime = new Date().toLocaleString('en-GB', {
          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false,
        }) + ' UTC';
        const botUsername = (state.settings.bot_username || 'starboxnftbot').replace(/^@/, '');
        const text =
          `💎 <b>${Number(w.amount_gram).toFixed(4)} TON PAID ON TON</b> ✅\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>User:</b> ${uname}\n` +
          `🏷 <b>Tier:</b> ${tier}\n` +
          `👥 <b>Valid Refs:</b> ${validRefs}\n` +
          `📊 <b>TON Payout:</b> #${payoutNum}${payoutNum === 1 ? ' (First TON Payout)' : ''}\n` +
          `🏦 <b>Wallet:</b> <code>${maskedWallet}</code>\n` +
          `🕒 <b>Time:</b> ${paidTime}\n` +
          `🔗 <a href="${tonviewerUrl}">Verify on Tonviewer →</a>`;
        const buttons = [
          { text: 'Open @' + botUsername, url: `https://t.me/${botUsername}?start=payout` },
          { text: '🔗 View Transaction', url: tonviewerUrl },
        ];
        const fs = require('fs');
        const path = require('path');
        const imgPath = path.join(__dirname, '../public/payout-card.jpg');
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
        console.warn('[Admin] Failed to post on-chain payout proof:', e.message);
      }
    }

    res.json({ ok: true, status: 'paid' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

// 4. DEPOSITS
router.get('/deposits', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT d.*, u.username, u.first_name
      FROM ton_deposits d
      LEFT JOIN users u ON u.telegram_id = d.telegram_id
      ORDER BY d.created_at DESC
      LIMIT 150
    `);
    res.json({ ok: true, deposits: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/deposits/manual', async (req, res) => {
  const tid = String(req.body?.telegram_id || '').trim();
  const amountTon = Number(req.body?.amount_ton || 0);
  const purpose = String(req.body?.purpose || 'deposit');
  const memo = String(req.body?.memo || `MANUAL_${tid}`);
  const verifyUser = Boolean(req.body?.verify_user);
  if (!tid || !Number.isFinite(amountTon) || amountTon <= 0) {
    return res.status(400).json({ ok: false, error: 'Valid Telegram ID and TON amount required' });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const txHash = `manual_${Date.now()}_${tid}`;
    await client.query(
      `INSERT INTO ton_deposits (tx_hash, telegram_id, amount_ton, memo, purpose) VALUES ($1,$2,$3,$4,$5)`,
      [txHash, tid, amountTon, memo, purpose]
    );
    await client.query(
      `UPDATE users SET deposited_gram_balance = COALESCE(deposited_gram_balance,0) + $2 ${verifyUser ? ', is_verified = TRUE' : ''} WHERE telegram_id = $1`,
      [tid, amountTon]
    );
    await client.query(
      `INSERT INTO activity_log (telegram_id, title, type, delta_gram) VALUES ($1,$2,'convert',$3)`,
      [tid, `Manual Deposit Credited (${memo})`, amountTon]
    );
    await client.query('COMMIT');
    res.json({ ok: true, tx_hash: txHash });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

// 5. TASKS CRUD
router.get('/tasks', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT t.*, (SELECT COUNT(*)::int FROM task_claims c WHERE c.task_id = t.id) AS claim_count
      FROM tasks t ORDER BY is_active DESC, category ASC, id ASC
    `);
    res.json({ ok: true, tasks: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/tasks', async (req, res) => {
  const { id, title, subtitle, category, reward_stbx, url, icon, target, max_clicks, is_active } = req.body || {};
  const taskId = String(id || `task_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!title || !category) return res.status(400).json({ ok: false, error: 'Title and category are required' });
  try {
    const r = await pool.query(
      `INSERT INTO tasks (id, title, subtitle, category, reward_stbx, reward_gram, url, icon, target, max_clicks, is_active)
       VALUES ($1,$2,$3,$4,$5,0,$6,$7,$8,$9,$10) RETURNING *`,
      [
        taskId,
        title.trim(),
        String(subtitle || ''),
        String(category),
        Number(reward_stbx || 0),
        String(url || ''),
        String(icon || 'gift'),
        Math.max(1, Number(target || 1)),
        Math.max(0, Math.floor(Number(max_clicks || 0))),
        is_active !== false,
      ]
    );
    res.json({ ok: true, task: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/tasks/:id', async (req, res) => {
  const taskId = String(req.params.id);
  const { title, subtitle, category, reward_stbx, url, icon, target, max_clicks, is_active } = req.body || {};
  const sets = [];
  const params = [taskId];
  if (typeof title === 'string') { params.push(title.trim()); sets.push(`title = $${params.length}`); }
  if (typeof subtitle === 'string') { params.push(subtitle); sets.push(`subtitle = $${params.length}`); }
  if (typeof category === 'string') { params.push(category); sets.push(`category = $${params.length}`); }
  if (reward_stbx !== undefined) { params.push(Number(reward_stbx)); sets.push(`reward_stbx = $${params.length}`); }
  if (typeof url === 'string') { params.push(url); sets.push(`url = $${params.length}`); }
  if (typeof icon === 'string') { params.push(icon); sets.push(`icon = $${params.length}`); }
  if (target !== undefined) { params.push(Math.max(1, Number(target))); sets.push(`target = $${params.length}`); }
  if (max_clicks !== undefined) { params.push(Math.max(0, Math.floor(Number(max_clicks)))); sets.push(`max_clicks = $${params.length}`); }
  if (typeof is_active === 'boolean') { params.push(is_active); sets.push(`is_active = $${params.length}`); }
  if (!sets.length) return res.status(400).json({ ok: false, error: 'Nothing to update' });
  try {
    const r = await pool.query(`UPDATE tasks SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    res.json({ ok: true, task: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/tasks/:id', async (req, res) => {
  const taskId = String(req.params.id);
  try {
    await pool.query('DELETE FROM task_claims WHERE task_id = $1', [taskId]);
    await pool.query('DELETE FROM tasks WHERE id = $1', [taskId]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 6. PLANS CRUD + ACTIVE USER PLANS
router.get('/plans', async (req, res) => {
  try {
    const [cat, sold] = await Promise.all([
      pool.query('SELECT * FROM boost_plans_catalog ORDER BY sort_order ASC, key ASC'),
      pool.query(`SELECT plan_key, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active' AND expires_at > NOW())::int AS active FROM user_boost_plans GROUP BY plan_key`),
    ]);
    const statsMap = {};
    for (const row of sold.rows) statsMap[row.plan_key] = row;
    res.json({
      ok: true,
      plans: cat.rows.map((p) => ({
        ...p,
        price_gram: Number(p.price_gram),
        daily_stbx: Number(p.daily_stbx),
        validity_days: Number(p.validity_days),
        sold_total: statsMap[p.key]?.total || 0,
        active_now: statsMap[p.key]?.active || 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/plans', async (req, res) => {
  const p = req.body || {};
  const key = String(p.key || `plan_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!p.name) return res.status(400).json({ ok: false, error: 'Plan name required' });
  try {
    const r = await pool.query(
      `INSERT INTO boost_plans_catalog (key, name, price_gram, validity_days, daily_stbx, image, grad, lip, btn_color, badge, coming_soon, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        key,
        String(p.name).trim(),
        Number(p.price_gram || 0),
        Number(p.validity_days || 5),
        Number(p.daily_stbx || 0),
        String(p.image || '/plans/starter.jpg'),
        String(p.grad || 'grad-emerald'),
        String(p.lip || '#065F46'),
        String(p.btn_color || '#12A150'),
        String(p.badge || `${p.validity_days || 5} DAYS`),
        Boolean(p.coming_soon),
        p.is_active !== false,
        Number(p.sort_order || 10),
      ]
    );
    invalidateDynamicCache();
    res.json({ ok: true, plan: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/plans/:key', async (req, res) => {
  const key = String(req.params.key);
  const b = req.body || {};
  const map = {
    name: 'name',
    price_gram: 'price_gram',
    validity_days: 'validity_days',
    daily_stbx: 'daily_stbx',
    image: 'image',
    grad: 'grad',
    lip: 'lip',
    btn_color: 'btn_color',
    badge: 'badge',
    coming_soon: 'coming_soon',
    is_active: 'is_active',
    sort_order: 'sort_order',
  };
  const sets = [];
  const params = [key];
  for (const [k, col] of Object.entries(map)) {
    if (b[k] !== undefined) {
      params.push(b[k]);
      sets.push(`${col} = $${params.length}`);
    }
  }
  if (!sets.length) return res.status(400).json({ ok: false, error: 'Nothing to update' });
  try {
    const r = await pool.query(`UPDATE boost_plans_catalog SET ${sets.join(', ')} WHERE key = $1 RETURNING *`, params);
    invalidateDynamicCache();
    res.json({ ok: true, plan: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/plans/:key', async (req, res) => {
  try {
    await pool.query('DELETE FROM boost_plans_catalog WHERE key = $1', [String(req.params.key)]);
    invalidateDynamicCache();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/user-plans', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT p.*, u.username, u.first_name
      FROM user_boost_plans p
      LEFT JOIN users u ON u.telegram_id = p.telegram_id
      ORDER BY p.id DESC LIMIT 120
    `);
    res.json({ ok: true, user_plans: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/user-plans/:id/expire', async (req, res) => {
  try {
    await pool.query(`UPDATE user_boost_plans SET status = 'expired', expires_at = NOW() WHERE id = $1`, [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 7. GAMES MANAGER
router.get('/games', async (req, res) => {
  try {
    const [gRes, rRes] = await Promise.all([
      pool.query('SELECT * FROM game_settings ORDER BY sort_order ASC, key ASC'),
      pool.query(`SELECT game_key, COUNT(*)::int AS runs_today, COALESCE(SUM(reward_stbx),0)::float AS stbx_today FROM game_runs WHERE run_date = CURRENT_DATE GROUP BY game_key`),
    ]);
    const stats = {};
    for (const row of rRes.rows) stats[row.game_key] = row;
    res.json({
      ok: true,
      games: gRes.rows.map((g) => ({
        ...g,
        max_runs: Number(g.max_runs),
        max_reward_stbx: Number(g.max_reward_stbx),
        runs_today: stats[g.key]?.runs_today || 0,
        stbx_today: stats[g.key]?.stbx_today || 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/games/:key', async (req, res) => {
  const key = String(req.params.key);
  const b = req.body || {};
  const sets = [];
  const params = [key];
  if (typeof b.name === 'string') { params.push(b.name.trim()); sets.push(`name = $${params.length}`); }
  if (typeof b.description === 'string') { params.push(b.description); sets.push(`description = $${params.length}`); }
  if (b.max_runs !== undefined) { params.push(Number(b.max_runs)); sets.push(`max_runs = $${params.length}`); }
  if (b.max_reward_stbx !== undefined) { params.push(Number(b.max_reward_stbx)); sets.push(`max_reward_stbx = $${params.length}`); }
  if (typeof b.locked === 'boolean') { params.push(b.locked); sets.push(`locked = $${params.length}`); }
  if (!sets.length) return res.status(400).json({ ok: false, error: 'Nothing to update' });
  try {
    const r = await pool.query(`UPDATE game_settings SET ${sets.join(', ')} WHERE key = $1 RETURNING *`, params);
    invalidateDynamicCache();
    res.json({ ok: true, game: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 8. CHANNELS CRUD
router.get('/channels', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM required_channels ORDER BY sort_order ASC, id ASC');
    res.json({ ok: true, channels: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/channels', async (req, res) => {
  const { id, username, title, url, is_active, sort_order } = req.body || {};
  const cleanUser = String(username || '').replace(/^@/, '').trim();
  if (!cleanUser || !title) return res.status(400).json({ ok: false, error: 'Username and title are required' });
  const chId = String(id || `ch_${Date.now()}`).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const chUrl = String(url || `https://t.me/${cleanUser}`).trim();
  try {
    const r = await pool.query(
      `INSERT INTO required_channels (id, username, title, url, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [chId, cleanUser, String(title).trim(), chUrl, is_active !== false, Number(sort_order || 10)]
    );
    invalidateDynamicCache();
    res.json({ ok: true, channel: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/channels/:id', async (req, res) => {
  const id = String(req.params.id);
  const b = req.body || {};
  const sets = [];
  const params = [id];
  if (typeof b.username === 'string') { params.push(b.username.replace(/^@/, '').trim()); sets.push(`username = $${params.length}`); }
  if (typeof b.title === 'string') { params.push(b.title.trim()); sets.push(`title = $${params.length}`); }
  if (typeof b.url === 'string') { params.push(b.url.trim()); sets.push(`url = $${params.length}`); }
  if (typeof b.is_active === 'boolean') { params.push(b.is_active); sets.push(`is_active = $${params.length}`); }
  if (b.sort_order !== undefined) { params.push(Number(b.sort_order)); sets.push(`sort_order = $${params.length}`); }
  if (!sets.length) return res.status(400).json({ ok: false, error: 'Nothing to update' });
  try {
    const r = await pool.query(`UPDATE required_channels SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
    invalidateDynamicCache();
    res.json({ ok: true, channel: r.rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/channels/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM required_channels WHERE id = $1', [String(req.params.id)]);
    invalidateDynamicCache();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 9. CHECK-IN REWARDS
router.get('/checkin', async (req, res) => {
  try {
    const r = await pool.query('SELECT day, reward FROM checkin_rewards ORDER BY day ASC');
    res.json({ ok: true, days: r.rows.map((d) => ({ day: Number(d.day), reward: Number(d.reward) })) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.put('/checkin', async (req, res) => {
  const days = Array.isArray(req.body?.days) ? req.body.days : [];
  if (!days.length) return res.status(400).json({ ok: false, error: 'Invalid days array' });
  try {
    for (const d of days) {
      await pool.query(
        `INSERT INTO checkin_rewards (day, reward) VALUES ($1,$2)
         ON CONFLICT (day) DO UPDATE SET reward = EXCLUDED.reward`,
        [Number(d.day), Math.max(0, Number(d.reward || 0))]
      );
    }
    invalidateDynamicCache();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 10. GLOBAL SETTINGS
router.get('/settings', async (req, res) => {
  try {
    const state = await getDynamicState();
    res.json({ ok: true, settings: state.settings });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.put('/settings', async (req, res) => {
  const settings = req.body?.settings || {};
  if (typeof settings !== 'object') return res.status(400).json({ ok: false, error: 'Invalid settings object' });
  try {
    for (const [k, v] of Object.entries(settings)) {
      await pool.query(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ($1,$2,NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [String(k), String(v ?? '')]
      );
    }
    invalidateDynamicCache();
    const state = await getDynamicState();
    res.json({ ok: true, settings: state.settings });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 11. TELEGRAM BROADCAST
router.get('/broadcasts', async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM admin_broadcasts ORDER BY id DESC LIMIT 30');
    res.json({ ok: true, broadcasts: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/broadcast', async (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN not configured' });

  const message = String(req.body?.message || '').trim();
  const audience = String(req.body?.audience || 'all'); // all | verified | unverified
  const buttonText = String(req.body?.button_text || '').trim();
  if (!message) return res.status(400).json({ ok: false, error: 'Message text is required' });

  try {
    let where = 'WHERE is_banned = FALSE';
    if (audience === 'verified') where += ' AND is_verified = TRUE';
    if (audience === 'unverified') where += ' AND is_verified = FALSE';
    const uRes = await pool.query(`SELECT telegram_id FROM users ${where} ORDER BY created_at DESC`);
    const ids = uRes.rows.map((r) => r.telegram_id);

    const ins = await pool.query(
      `INSERT INTO admin_broadcasts (audience, message, button_text, total_target, status)
       VALUES ($1,$2,$3,$4,'running') RETURNING id`,
      [audience, message, buttonText, ids.length]
    );
    const bId = ins.rows[0].id;
    const webAppUrl = process.env.WEBAPP_URL || 'https://starbox-app.opkaka061.workers.dev';

    // Run async in background so HTTP responds right away
    res.json({ ok: true, broadcast_id: bId, total_target: ids.length, status: 'running' });

    (async () => {
      let sent = 0;
      let failed = 0;
      const replyMarkup = buttonText
        ? { inline_keyboard: [[{ text: buttonText, web_app: { url: webAppUrl } }]] }
        : undefined;
      for (const tid of ids) {
        try {
          const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: tid,
              text: message,
              parse_mode: 'HTML',
              reply_markup: replyMarkup,
            }),
          });
          if (r.ok) sent++;
          else failed++;
        } catch {
          failed++;
        }
        if ((sent + failed) % 10 === 0) {
          await pool.query(
            `UPDATE admin_broadcasts SET sent_count = $2, failed_count = $3 WHERE id = $1`,
            [bId, sent, failed]
          );
        }
        await new Promise((r) => setTimeout(r, 45));
      }
      await pool.query(
        `UPDATE admin_broadcasts SET sent_count = $2, failed_count = $3, status = 'done' WHERE id = $1`,
        [bId, sent, failed]
      );
    })();
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
