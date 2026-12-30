// STARBOX EARN · Web Admin Console — app logic
// Split from index.html. Covers every /api/admin/* endpoint.

const TOKEN_KEY = 'starbox_admin_token';
let token = localStorage.getItem(TOKEN_KEY) || '';
let currentTab = 'overview';
let loadingCount = 0;

// ---------------- icons (feather-style, stroke) ----------------
const ICONS = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  withdrawals: '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
  deposits: '<line x1="17" y1="7" x2="7" y2="17"/><polyline points="17 17 7 17 7 7"/>',
  tasks: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  plans: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  userPlans: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  games: '<line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15" cy="13" r="1"/><circle cx="18" cy="11" r="1"/><rect x="2" y="6" width="20" height="12" rx="4"/>',
  channels: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  checkin: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><polyline points="9 16 11 18 15 14"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  broadcast: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  'user-check': '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
  crown: '<path d="M2 18h20l-2-11-5 4-3-7-3 7-5-4z"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  'trending-up': '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
};
function icon(name) {
  const body = ICONS[name] || ICONS.zap;
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
}

// ---------------- utils ----------------
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function toast(msg, type) {
  type = type || 'ok';
  const root = document.getElementById('toast-root');
  if (!root) return;
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'ok' ? 'ok' : type === 'err' ? 'err' : 'warn');
  t.textContent = msg;
  root.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
function fmt(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
  if (v >= 10000) return (v / 1000).toFixed(1) + 'k';
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}
async function api(path, opts) {
  opts = opts || {};
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, { ...opts, headers });
  let json = null;
  try { json = await res.json(); } catch (e) { /* no json */ }
  if (!res.ok) {
    const err = new Error((json && json.error) || ('Request failed (' + res.status + ')'));
    err.status = res.status;
    throw err;
  }
  return json;
}
async function login(username, password) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username || 'admin', password: password || '' }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) throw new Error(json.error || 'Login failed');
  localStorage.setItem(TOKEN_KEY, json.token);
  token = json.token;
  return api('/api/admin/me');
}
function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  token = '';
}
async function logout() {
  clearToken();
  closeModal();
  toggleSidebar(false);
  document.getElementById('app').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  const pw = document.getElementById('login-password');
  if (pw) pw.value = '';
}
function toggleSidebar(open) {
  const app = document.getElementById('app');
  if (!app) return;
  app.classList.toggle('sidebar-open', open === undefined ? !app.classList.contains('sidebar-open') : !!open);
}
function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  document.body.classList.remove('modal-open');
}
function setLoading(on) {
  loadingCount = Math.max(0, loadingCount + (on ? 1 : -1));
  document.body.classList.toggle('is-loading', loadingCount > 0);
}
async function refreshCurrent() {
  const btn = document.getElementById('refresh-btn');
  if (btn) { btn.classList.add('spinning'); btn.disabled = true; }
  try { await refreshTab(currentTab); } finally {
    if (btn) { btn.classList.remove('spinning'); btn.disabled = false; }
  }
}

// ---------------- nav ----------------
const TABS = [
  ['overview', 'Overview', 'Dashboard'],
  ['users', 'Users', 'Operations'],
  ['withdrawals', 'Withdrawals', 'Operations'],
  ['deposits', 'Deposits', 'Operations'],
  ['tasks', 'Tasks', 'Catalogue'],
  ['plans', 'STBX Plans', 'Catalogue'],
  ['userPlans', 'User Plans', 'Catalogue'],
  ['games', 'Games', 'Catalogue'],
  ['channels', 'Channels', 'Catalogue'],
  ['checkin', 'Check-in', 'System'],
  ['settings', 'Settings', 'System'],
  ['broadcast', 'Broadcast', 'System'],
];

function buildNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  nav.innerHTML = '';
  let lastGroup = '';
  for (const [id, label, group] of TABS) {
    if (group !== lastGroup) {
      const g = document.createElement('div');
      g.className = 'nav-group';
      g.textContent = group;
      nav.appendChild(g);
      lastGroup = group;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-item' + (id === currentTab ? ' active' : '');
    b.dataset.tab = id;
    b.innerHTML = icon(id) + '<span>' + esc(label) + '</span>';
    b.addEventListener('click', () => showTab(id));
    nav.appendChild(b);
  }
}

function showTab(id) {
  currentTab = id;
  toggleSidebar(false);
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
  document.querySelectorAll('section[id^="tab-"]').forEach((s) => {
    s.classList.toggle('hidden', s.id !== 'tab-' + id);
  });
  const map = {
    overview: 'Platform overview & activity',
    users: 'User directory, verification, VIP and balance adjustments',
    withdrawals: 'Approve or reject pending TON withdrawals',
    deposits: 'Verified TON deposits and manual crediting',
    tasks: 'Task catalogue management',
    plans: 'Boost plan catalogue management',
    userPlans: 'Active/expired user boost plans',
    games: 'Arcade game configuration',
    channels: 'Required Telegram channels',
    checkin: 'Daily check-in reward schedule',
    settings: 'Global app settings',
    broadcast: 'Send Telegram broadcast to users'
  };
  const top = document.getElementById('topbar-title');
  const sub = document.getElementById('topbar-sub');
  const tabInfo = TABS.find((t) => t[0] === id);
  if (top) top.textContent = tabInfo ? tabInfo[1] : id;
  if (sub) sub.textContent = map[id] || '';
  // Only auto-load tab content once authenticated (login sets the token).
  if (token) refreshTab(id);
}

function skeletonHtml() {
  return '<div class="sk-wrap">' +
    '<div class="sk-kpis"><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div><div class="sk sk-kpi"></div></div>' +
    '<div class="sk sk-bar"></div><div class="sk sk-card"></div></div>';
}
async function refreshTab(id) {
  const sec = document.getElementById('tab-' + id);
  if (!sec) return;
  if (!sec.innerHTML.trim()) sec.innerHTML = skeletonHtml();
  else sec.classList.add('is-loading');
  setLoading(true);
  try {
    const html = await loadTab(id);
    sec.innerHTML = html;
    sec.classList.remove('is-loading');
    sec.classList.remove('tab-in');
    void sec.offsetWidth;
    sec.classList.add('tab-in');
  } catch (e) {
    sec.classList.remove('is-loading');
    sec.innerHTML = '<div class="empty">Error: ' + esc(e.message) + '</div>';
  } finally {
    setLoading(false);
  }
}

// ---------------- helpers ----------------
function badge(v) {
  let cls = 'b-gray';
  let text = v;
  if (v === true || v === 'true') { cls = 'b-green'; text = 'yes'; }
  else if (v === false || v === 'false') { cls = 'b-gray'; text = 'no'; }
  else if (v === 'active' || v === 'paid') { cls = 'b-green'; }
  else if (v === 'pending') { cls = 'b-amber'; }
  else if (v === 'rejected') { cls = 'b-red'; }
  else if (v === 'expired') { cls = 'b-gray'; }
  return { __html: '<span class="badge ' + cls + '"><i></i>' + esc(text) + '</span>' };
}
function relTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d)) return '—';
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h ago';
  return Math.floor(h / 24) + 'd ago';
}
function kvHtml(pairs) {
  return '<div class="kv">' + pairs.map((p) => '<div class="kv-row"><span class="kv-k">' + esc(p[0]) + '</span><span class="kv-v">' +
    (p[1] && typeof p[1] === 'object' && p[1].__html ? p[1].__html : esc(p[1])) + '</span></div>').join('') + '</div>';
}
function tableHtml(headers, rows) {
  let html = '<div class="table-wrap responsive"><table><thead><tr>';
  for (const h of headers) html += '<th>' + esc(h) + '</th>';
  html += '</tr></thead><tbody>';
  for (const r of rows) {
    html += '<tr>';
    for (let i = 0; i < r.length; i++) {
      const c = r[i];
      const h = headers[i] == null ? '' : String(headers[i]);
      const cls = h === 'Actions' ? ' class="cell-actions"' : '';
      const label = ' data-label="' + esc(h) + '"';
      if (c && typeof c === 'object' && c.__html) html += '<td' + cls + label + '>' + c.__html + '</td>';
      else html += '<td' + cls + label + '>' + esc(c) + '</td>';
    }
    html += '</tr>';
  }
  html += '</tbody></table></div>';
  return html;
}
function cardKpi(label, val, sub, ico, tone) {
  return '<div class="card kpi tone-' + esc(tone || 'gold') + '">' +
    '<div class="kpi-top"><span class="kpi-ico">' + icon(ico || 'zap') + '</span><span class="kpi-label">' + esc(label) + '</span></div>' +
    '<div class="kpi-val">' + esc(val) + '</div>' +
    '<div class="kpi-sub">' + esc(sub) + '</div></div>';
}
function openModal(title, bodyHtml) {
  let root = document.getElementById('modal-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'modal-root';
    root.className = 'modal-overlay';
    document.body.appendChild(root);
  }
  root.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + esc(title) + '</h3>' +
    '<button type="button" class="icon-btn modal-close" aria-label="Close" onclick="closeModal()">' + icon('x') + '</button></div>' + bodyHtml + '</div>';
  document.body.classList.add('modal-open');
  root.scrollTop = 0;
}

// Build a JSON body from a modal form using its data-fields attribute.
// Format: "name:str,name:num,name:bool,..."
function collectFields(form) {
  const tokens = (form.getAttribute('data-fields') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const body = {};
  for (const t of tokens) {
    const m = t.match(/^([^:]+):(.+)$/);
    const name = m ? m[1] : t;
    const type = m ? m[2] : 'str';
    if (type === 'bool') {
      const el = form.querySelector('input[name="' + name + '"]');
      if (el) body[name] = el.checked;
    } else if (type === 'num') {
      const el = form.querySelector('input[name="' + name + '"]');
      if (el) {
        const v = el.value;
        body[name] = (v === '' || v === undefined || v === null) ? 0 : Number(v);
      }
    } else {
      const el = form.querySelector('input[name="' + name + '"], select[name="' + name + '"], textarea[name="' + name + '"]');
      if (el) body[name] = el.value;
    }
  }
  return body;
}

// ---------------- loadTab dispatcher ----------------
async function loadTab(id) {
  switch (id) {
    case 'overview': return renderOverview();
    case 'users': return renderUsers();
    case 'withdrawals': return renderWithdrawals();
    case 'deposits': return renderDeposits();
    case 'tasks': return renderTasks();
    case 'plans': return renderPlans();
    case 'userPlans': return renderUserPlans();
    case 'games': return renderGames();
    case 'channels': return renderChannels();
    case 'checkin': return renderCheckin();
    case 'settings': return renderSettings();
    case 'broadcast': return renderBroadcast();
    default: return Promise.resolve('');
  }
}

// ---------------- Overview ----------------
async function renderOverview() {
  try {
    const d = await api('/api/admin/stats');
    const s = d.users || {};
    const p = d.plans || {};
    const w = d.withdrawals || {};
    const dep = d.deposits || {};
    const dateStr = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    let html = '<div class="hero-card">' +
      '<div class="hero-copy">' +
      '<span class="hero-eyebrow"><span class="live-dot"></span>Live console</span>' +
      '<h3 class="arcade-title">Welcome back, <span>Admin</span></h3>' +
      '<p>' + esc(dateStr) + ' · Here\'s what\'s happening across STARBOX EARN right now.</p>' +
      '</div>' +
      '<div class="hero-actions">' +
      '<button type="button" class="btn btn-gold btn-sm" onclick="refreshCurrent()">' + icon('refresh') + 'Refresh data</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="showTab(\'withdrawals\')">' + icon('withdrawals') + 'Payouts</button>' +
      '</div></div>';
    const tr = d.treasury || {};
    html += '<div class="grid g-4">';
    html += cardKpi('Hot Wallet (Auto)', tr.hot_ton != null ? tr.hot_ton.toFixed(4) + ' TON' : '—', 'Auto-payouts <= 50 STBX', 'wallet', 'cyan');
    html += cardKpi('Official Treasury', tr.official_ton != null ? tr.official_ton.toFixed(4) + ' TON' : '—', 'Receiving wallet', 'coins', 'emerald');
    html += cardKpi('Paid Today', ((w.paid_today_gram || 0)).toFixed(4) + ' TON', 'Yesterday: ' + ((w.paid_yesterday_gram || 0)).toFixed(4) + ' TON', 'trending-up', 'gold');
    html += cardKpi('Total Paid Out', ((w.paid_gram || 0)).toFixed(4) + ' TON', (w.paid_count || 0) + ' completed payouts', 'withdrawals', 'pink');
    html += '</div>';
    if (tr.hot_wallet) {
      const tonkeeperUrl = 'https://app.tonkeeper.com/transfer/' + encodeURIComponent(tr.hot_wallet);
      html += '<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;">' +
        '<div style="min-width:0;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#f0abfc;">Auto-Payout Hot Wallet</div>' +
        '<div class="mono" style="font-size:12.5px;color:#fff;word-break:break-all;">' + esc(tr.hot_wallet) + '</div></div>' +
        '<div style="display:flex;gap:8px;flex-shrink:0;">' +
        '<button type="button" class="btn btn-sm btn-ghost" onclick="copyText(\'' + esc(tr.hot_wallet) + '\')">Copy Address</button>' +
        '<a class="btn btn-sm btn-gold" href="' + tonkeeperUrl + '" target="_blank" rel="noopener">Load TON</a>' +
        '</div></div>';
    }
    html += '<div class="grid g-3">';
    html += cardKpi('New Users Today', s.new_today || 0, 'Joined today', 'users', 'emerald');
    html += cardKpi('Total Users', s.total_users, 'All-time members', 'users', 'gold');
    html += cardKpi('Verified Users', s.verified_users, 'Banned: ' + (s.banned_users || 0), 'user-check', 'emerald');
    html += cardKpi('VIP Users', s.vip_users, 'Has game pass', 'crown', 'violet');
    html += cardKpi('Total STBX', s.total_stbx, 'Across all users', 'zap', 'pink');
    html += cardKpi('Total GRAM', s.total_gram, 'Across all users', 'coins', 'blue');
    html += cardKpi('Deposited GRAM', s.total_deposited_gram, 'External deposits', 'wallet', 'cyan');
    html += '</div>';
    html += '<div class="grid g-3">';
    html += cardKpi('Active Boost Plans', p.active_plans, 'Total sold: ' + (p.total_plans_sold || 0), 'layers', 'violet');
    html += cardKpi('Plans Revenue', p.plans_revenue_ton, 'Sum of plan prices', 'trending-up', 'gold');
    html += cardKpi('Pending Withdrawals', w.pending_count, 'Awaiting review', 'clock', 'amber');
    html += cardKpi('Deposits', dep.deposit_count, 'Total TON: ' + (dep.deposit_ton_total || 0).toFixed(4), 'deposits', 'emerald');
    html += '</div>';
    html += '<div class="grid g-2">';
    html += cardKpi('Ads Today', d.today ? (d.today.ads_today || 0) : 0, 'Max per slot: 7 / 8', 'play', 'pink');
    html += cardKpi('Games Today', d.today ? (d.today.games_today || 0) : 0, 'Game STBX today: ' + ((d.today ? d.today.game_stbx_today : 0) || 0).toFixed(2), 'games', 'blue');
    html += '</div>';

    const actRows = (d.recent_activity || []).slice(0, 12).map((a) => [String(a.id), a.title || '—', a.type || '—', fmt(a.delta_stbx), fmt(a.delta_gram), relTime(a.created_at)]);
    html += '<div class="card"><h3>Recent Activity</h3>' + tableHtml(['ID', 'Title', 'Type', 'Δ STBX', 'Δ GRAM', 'Time'], actRows) + '</div>';

    const userRows = (d.recent_users || []).map((u) => [u.telegram_id, u.username || u.first_name || '—', fmt(u.stbx_balance), badge(u.is_verified)]);
    html += '<div class="card"><h3>Recent Users</h3>' + tableHtml(['Telegram ID', 'Username', 'STBX', 'Verified'], userRows) + '</div>';

    const days = (d.daily_registrations || []).slice(-7);
    if (days.length) {
      let max = Math.max.apply(null, days.map((x) => x.count || 0), 1);
      if (max < 1) max = 1;
      let bars = '<div class="grid" style="gap:8px">';
      for (const x of days) {
        const pct = Math.round(((x.count || 0) / max) * 100);
        bars += '<div style="display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted)"><span style="width:40px">' + esc(x.day) + '</span><div style="flex:1;background:#0a0f1c;border-radius:6px;height:14px;overflow:hidden"><div style="width:' + pct + '%;height:100%;background:linear-gradient(90deg,var(--blue),var(--indigo));border-radius:6px"></div></div><span>' + (x.count || 0) + '</span></div>';
      }
      bars += '</div>';
      html += '<div class="card"><h3>Registrations (last 7 days)</h3>' + bars + '</div>';
    }
    return html;
  } catch (e) {
    return '<div class="empty">Error: ' + esc(e.message) + '</div>';
  }
}

// ---------------- Users ----------------
let usersOffset = 0;

function usersToolbar(q, filter) {
  return '<div class="toolbar">' +
    '<label class="field grow"><span>Search</span><input id="u-q" placeholder="Telegram ID / username / name" value="' + esc(q) + '" onchange="refreshTab(\'users\')" /></label>' +
    '<label class="field"><span>Filter</span><select id="u-filter" onchange="refreshTab(\'users\')"><option value="all"' + (filter === 'all' ? ' selected' : '') + '>All</option><option value="verified"' + (filter === 'verified' ? ' selected' : '') + '>Verified</option><option value="unverified"' + (filter === 'unverified' ? ' selected' : '') + '>Unverified</option><option value="banned"' + (filter === 'banned' ? ' selected' : '') + '>Banned</option><option value="vip"' + (filter === 'vip' ? ' selected' : '') + '>VIP</option></select></label>' +
    '<button type="button" class="btn btn-ghost" onclick="refreshTab(\'users\')">' + icon('refresh') + 'Reload</button>' +
    '</div>';
}
function usersTable(d) {
  return '<div class="card"><h3>Users <span class="hint">(total ' + fmt(d.total) + ')</span></h3>' + tableHtml(
    ['Telegram ID', 'Username', 'STBX', 'GRAM', 'Deposited', 'Verified', 'VIP', 'Banned', 'Refs', 'Actions'],
    d.users.map((u) => [u.telegram_id, u.username || u.first_name || '—', fmt(u.stbx_balance), fmt(u.gram_balance), fmt(u.deposited_gram_balance), badge(u.is_verified), badge(u.has_game_pass), badge(u.is_banned), u.ref_count || 0, { __html: '<button class="btn btn-sm" onclick="openUser(\'' + esc(u.telegram_id) + '\')">View</button>' }])
  ) + '</div>';
}
async function loadUsers() {
  const q = (document.getElementById('u-q') ? document.getElementById('u-q').value : '') || '';
  const filter = (document.getElementById('u-filter') ? document.getElementById('u-filter').value : 'all') || 'all';
  const d = await api('/api/admin/users?q=' + encodeURIComponent(q) + '&filter=' + encodeURIComponent(filter) + '&limit=25&offset=' + usersOffset);
  let html = usersToolbar(q, filter);
  if (d.users && d.users.length) html += usersTable(d);
  else html += '<div class="empty">No users found.</div>';
  if (d.users && d.users.length >= 25) {
    html += '<div style="margin-top:10px"><button class="btn btn-ghost" onclick="loadUsersMore()">Load more</button></div>';
  }
  return html;
}
async function loadUsersMore() {
  usersOffset += 25;
  const sec = document.getElementById('tab-users');
  if (!sec) return;
  try {
    const q = (document.getElementById('u-q') ? document.getElementById('u-q').value : '') || '';
    const filter = (document.getElementById('u-filter') ? document.getElementById('u-filter').value : 'all') || 'all';
    const d = await api('/api/admin/users?q=' + encodeURIComponent(q) + '&filter=' + encodeURIComponent(filter) + '&limit=25&offset=' + usersOffset);
    sec.innerHTML = usersToolbar(q, filter) + (d.users && d.users.length ? usersTable(d) : '<div class="empty">No more users.</div>');
  } catch (e) {
    toast('Load users failed: ' + e.message, 'err');
  }
}
async function renderUsers() {
  usersOffset = 0;
  return loadUsers();
}

async function openUser(tid) {
  const sec = document.getElementById('tab-users');
  if (!sec) return;
  try {
    const d = await api('/api/admin/users/' + encodeURIComponent(tid));
    const u = d.user || {};
    let html = '<div class="toolbar"><button class="btn btn-ghost" onclick="showTab(\'users\')">← Back to list</button></div>';
    html += '<div class="card"><h3>User <span class="hint">' + esc(u.telegram_id) + '</span></h3>';
    html += '<div class="row-actions" style="margin-bottom:12px">';
    html += '<button class="btn btn-sm" onclick="editUser(\'' + esc(tid) + '\')">Edit</button>';
    html += '<button class="btn btn-sm btn-gold" onclick="adjustBalance(\'' + esc(tid) + '\')">Adjust Balance</button>';
    html += '</div>';
    html += kvHtml([
      ['Telegram ID', u.telegram_id],
      ['Username', u.username || u.first_name || '—'],
      ['STBX balance', fmt(u.stbx_balance)],
      ['GRAM balance', fmt(u.gram_balance)],
      ['Deposited GRAM', fmt(u.deposited_gram_balance)],
      ['Verified', badge(u.is_verified)],
      ['VIP (game pass)', badge(u.has_game_pass)],
      ['Banned', badge(u.is_banned)]
    ]) + '</div>';
    if (u.ban_reason) html += '<div class="card"><h3>Ban Reason</h3><div>' + esc(u.ban_reason) + '</div></div>';
    if ((d.referrals || []).length) {
      html += '<div class="card"><h3>Referrals</h3>' + tableHtml(['Telegram ID', 'Username', 'Joined'], (d.referrals || []).map((r) => [r.telegram_id, r.username || r.first_name || '—', relTime(r.created_at)])) + '</div>';
    }
    if ((d.activity || []).length) {
      html += '<div class="card"><h3>Recent Activity</h3>' + tableHtml(['Title', 'Type', 'Δ STBX', 'Δ GRAM', 'Time'], (d.activity || []).slice(0, 15).map((a) => [a.title, a.type, fmt(a.delta_stbx), fmt(a.delta_gram), relTime(a.created_at)])) + '</div>';
    }
    if ((d.withdrawals || []).length) {
      html += '<div class="card"><h3>Withdrawals</h3>' + tableHtml(['ID', 'Amount GRAM', 'Amount STBX', 'Status', 'TX'], (d.withdrawals || []).map((w) => [w.id, w.amount_gram, w.amount_stbx || 0, badge(w.status), (w.tx_hash || '').slice(0, 12)])) + '</div>';
    }
    if ((d.deposits || []).length) {
      html += '<div class="card"><h3>TON Deposits</h3>' + tableHtml(['TX', 'Amount TON', 'Purpose', 'Memo'], (d.deposits || []).map((x) => [x.tx_hash, x.amount_ton, x.purpose || '—', x.memo || '—'])) + '</div>';
    }
    if ((d.plans || []).length) {
      html += '<div class="card"><h3>Boost Plans</h3>' + tableHtml(['ID', 'Plan', 'Status', 'Runs', 'Runs Left', 'Max Token', 'Expires'], (d.plans || []).map((p) => {
        const runs = Number(p.validity_days || 0);
        const done = Number(p.claims_done || 0);
        return [p.id, p.plan_key, badge(p.status), done + '/' + runs, Math.max(0, runs - done), Math.round(Number(p.daily_stbx || 0) * runs * 100) / 100, relTime(p.expires_at)];
      })) + '</div>';
    }
    sec.innerHTML = html;
  } catch (e) {
    sec.innerHTML = '<div class="empty">Error: ' + esc(e.message) + '</div>';
  }
}

function checkAttr(v) {
  return v ? ' checked' : '';
}
async function editUser(tid) {
  try {
    const d = await api('/api/admin/users/' + encodeURIComponent(tid));
    const u = d.user || {};
    openModal('Edit User ' + esc(tid), `
      <form data-endpoint="/api/admin/users/${encodeURIComponent(tid)}" data-method="PATCH" data-fields="is_verified:bool,has_game_pass:bool,is_banned:bool,ban_reason:str,wallet_address:str">
        <label class="field"><span>Is Verified</span><input type="checkbox" name="is_verified" value="1"${checkAttr(u.is_verified)} /></label>
        <label class="field"><span>Has Game Pass</span><input type="checkbox" name="has_game_pass" value="1"${checkAttr(u.has_game_pass)} /></label>
        <label class="field"><span>Banned</span><input type="checkbox" name="is_banned" value="1"${checkAttr(u.is_banned)} /></label>
        <label class="field"><span>Ban Reason</span><input type="text" name="ban_reason" value="${esc(u.ban_reason || '')}" /></label>
        <label class="field"><span>Wallet Address</span><input type="text" name="wallet_address" value="${esc(u.wallet_address || '')}" /></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button></div>
      </form>`);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
function adjustBalance(tid) {
  openModal('Adjust Balance ' + esc(tid), `
    <form data-endpoint="/api/admin/users/${encodeURIComponent(tid)}/adjust-balance" data-method="POST" data-fields="delta_stbx:num,delta_gram:num,delta_deposited_gram:num,note:str">
      <label class="field"><span>Δ STBX</span><input type="number" name="delta_stbx" step="0.0001" /></label>
      <label class="field"><span>Δ GRAM</span><input type="number" name="delta_gram" step="0.0001" /></label>
      <label class="field"><span>Δ Deposited GRAM</span><input type="number" name="delta_deposited_gram" step="0.0001" /></label>
      <label class="field"><span>Note</span><input type="text" name="note" placeholder="Admin adjustment" /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Apply</button></div>
    </form>`);
}

function copyText(text) {
  const val = String(text || '');
  if (!val) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(() => toast('Copied!')).catch(() => fallbackCopy(val));
  } else {
    fallbackCopy(val);
  }
}
function fallbackCopy(val) {
  const ta = document.createElement('textarea');
  ta.value = val;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); toast('Copied!'); } catch { toast('Copy failed', 'err'); }
  ta.remove();
}

// ---------------- Withdrawals ----------------
async function renderWithdrawals() {
  const status = (document.getElementById('wd-status') ? document.getElementById('wd-status').value : 'all') || 'all';
  const d = await api('/api/admin/withdrawals?status=' + encodeURIComponent(status));
  let html = '<div class="toolbar"><label class="field grow"><span>Status filter</span><select id="wd-status" onchange="refreshTab(\'withdrawals\')"><option value="all"' + (status === 'all' ? ' selected' : '') + '>All</option><option value="pending"' + (status === 'pending' ? ' selected' : '') + '>Pending</option><option value="paid"' + (status === 'paid' ? ' selected' : '') + '>Paid</option><option value="rejected"' + (status === 'rejected' ? ' selected' : '') + '>Rejected</option></select></label><button class="btn btn-ghost" onclick="refreshTab(\'withdrawals\')">Reload</button></div>';
  if (d.withdrawals && d.withdrawals.length) {
    const rows = d.withdrawals.map((w) => {
      const walletStr = String(w.wallet_address || '');
      const shortWallet = walletStr ? walletStr.slice(0, 6) + '...' + walletStr.slice(-4) : '—';
      const walletCell = walletStr
        ? { __html: '<span class="mono">' + esc(shortWallet) + '</span> <button type="button" class="btn btn-sm btn-ghost" onclick="copyText(\'' + esc(walletStr) + '\')">Copy</button>' }
        : '—';
      const userLabel = (w.username ? '@' + w.username : w.telegram_id);
      const lastWd = w.last_withdrawal_at ? relTime(w.last_withdrawal_at) : 'First';
      const joined = w.user_joined_at ? relTime(w.user_joined_at) : '—';
      return [
        w.id,
        userLabel,
        w.amount_stbx || 0,
        Number(w.amount_gram || 0).toFixed(4),
        walletCell,
        lastWd,
        joined,
        badge(w.status),
        w.status === 'pending'
          ? { __html: '<button class="btn btn-sm btn-gold" onclick="sendOnChainWithdrawal(' + w.id + ')">Send On-Chain</button><button class="btn btn-sm btn-green" onclick="payWithdrawal(' + w.id + ',\'' + esc(walletStr) + '\',\'' + esc(w.amount_gram) + '\')">Pay</button><button class="btn btn-sm btn-red" onclick="rejectWithdrawal(' + w.id + ')">Reject</button>' }
          : '—'
      ];
    });
    html += '<div class="card"><h3>Withdrawals <span class="hint">(total ' + d.withdrawals.length + ')</span></h3>' + tableHtml(['ID', 'User', 'STBX', 'TON', 'Wallet', 'Last Withdrawal', 'Joined', 'Status', 'Actions'], rows) + '</div>';
  } else {
    html += '<div class="empty">No withdrawals found.</div>';
  }
  return html;
}
async function sendOnChainWithdrawal(id) {
  if (!confirm('Send TON on-chain from Hot Wallet for withdrawal #' + id + '?')) return;
  try {
    await api('/api/admin/withdrawals/' + id + '/send-onchain', { method: 'POST', body: '{}' });
    toast('Sent on-chain & marked paid!');
    refreshTab('withdrawals');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
function payWithdrawal(id, wallet = '', amountGram = '') {
  const walletBlock = wallet
    ? `<div class="field"><span>User Wallet (${esc(amountGram)} TON)</span><div style="display:flex;gap:8px;align-items:center;"><input type="text" readonly value="${esc(wallet)}" style="flex:1;" /><button type="button" class="btn btn-ghost" onclick="copyText('${esc(wallet)}')">Copy</button></div></div>`
    : '';
  openModal('Pay Withdrawal #' + esc(id), `
    <form data-endpoint="/api/admin/withdrawals/${id}/action" data-method="POST" data-fields="action:str,tx_hash:str,admin_note:str,post_proof:bool">
      <input type="hidden" name="action" value="paid" />
      ${walletBlock}
      <label class="field"><span>TX Hash</span><input type="text" name="tx_hash" /></label>
      <label class="field"><span>Admin Note</span><input type="text" name="admin_note" /></label>
      <label class="field"><span>Post payout proof to @starboxpayouts</span><input type="checkbox" name="post_proof" value="1" /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-green">Mark Paid</button></div>
    </form>`);
}
function rejectWithdrawal(id) {
  openModal('Reject Withdrawal #' + esc(id), `
    <form data-endpoint="/api/admin/withdrawals/${id}/action" data-method="POST" data-fields="action:str,admin_note:str">
      <input type="hidden" name="action" value="reject" />
      <label class="field"><span>Admin Note</span><input type="text" name="admin_note" /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-red">Reject & Refund</button></div>
    </form>`);
}

// ---------------- Deposits ----------------
async function renderDeposits() {
  const d = await api('/api/admin/deposits');
  let html = '<div class="toolbar"><button class="btn btn-primary" onclick="addDeposit()">Add Manual Deposit</button></div>';
  if (d.deposits && d.deposits.length) {
    html += '<div class="card"><h3>TON Deposits</h3>' + tableHtml(['TX Hash', 'Telegram ID', 'Username', 'Amount TON', 'Purpose', 'Memo', 'Time'], d.deposits.map((x) => [x.tx_hash, x.telegram_id, x.username || '—', x.amount_ton, x.purpose || '—', x.memo || '—', relTime(x.created_at)])) + '</div>';
  } else {
    html += '<div class="empty">No deposits.</div>';
  }
  return html;
}
function addDeposit() {
  openModal('Add Manual Deposit', `
    <form data-endpoint="/api/admin/deposits/manual" data-method="POST" data-fields="telegram_id:str,amount_ton:num,purpose:str,memo:str,verify_user:bool">
      <label class="field"><span>Telegram ID</span><input type="text" name="telegram_id" required /></label>
      <label class="field"><span>Amount (TON)</span><input type="number" name="amount_ton" step="0.0001" min="0.0001" required /></label>
      <label class="field"><span>Purpose</span><input type="text" name="purpose" value="deposit" /></label>
      <label class="field"><span>Memo</span><input type="text" name="memo" /></label>
      <label class="field"><span>Mark user verified</span><input type="checkbox" name="verify_user" value="1" /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Add Deposit</button></div>
    </form>`);
}

// ---------------- Tasks ----------------
const TASK_CATEGORIES = [
  ['featured', 'Featured (Home + Quick Tasks)'],
  ['quick', 'Quick Tasks (Earn tab)'],
  ['quest', 'Quests (Earn tab, needs Target)'],
];
const TASK_ICONS = ['gift', 'telegram', 'x', 'youtube', 'video', 'gamepad', 'partner', 'users', 'share', 'flame'];
function taskOptions(list, selected, labels) {
  const val = String(selected || '');
  const opts = list.map((v) => ({ v, label: labels ? (labels[v] || v) : v }));
  if (val && !opts.some((o) => o.v === val)) opts.push({ v: val, label: val });
  return opts.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === val ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('');
}
async function renderTasks() {
  const d = await api('/api/admin/tasks');
  let html = '<div class="toolbar"><button class="btn btn-primary" onclick="addTask()">Add Task</button></div>';
  if (d.tasks && d.tasks.length) {
    const rows = d.tasks.map((t) => {
      const clicks = Number(t.claim_count || 0);
      const maxClicks = Number(t.max_clicks || 0);
      return [
        t.id,
        t.title,
        t.category,
        fmt(t.reward_stbx) + ' STBX',
        t.category === 'quest' ? (t.target || 1) : '—',
        clicks,
        maxClicks > 0 ? maxClicks + ' (' + Math.max(0, maxClicks - clicks) + ' left)' : '∞ unlimited',
        badge(t.is_active),
        { __html: '<button class="btn btn-sm" onclick="editTask(\'' + esc(t.id) + '\')">Edit</button><button class="btn btn-sm btn-red" onclick="delTask(\'' + esc(t.id) + '\')">Del</button>' }
      ];
    });
    html += '<div class="card"><h3>Tasks <span class="hint">(total ' + d.tasks.length + ')</span></h3>' + tableHtml(['ID', 'Title', 'Category', 'Token Reward', 'Target', 'Clicks Done', 'Click Limit', 'Active', 'Actions'], rows) + '</div>';
  } else {
    html += '<div class="empty">No tasks.</div>';
  }
  return html;
}
function taskFormHtml(t) {
  const isEdit = Boolean(t);
  const catLabels = {};
  for (const [v, label] of TASK_CATEGORIES) catLabels[v] = label;
  return `
    <label class="field"><span>Title *</span><input type="text" name="title" value="${isEdit ? esc(t.title) : ''}" required /></label>
    <label class="field"><span>Subtitle</span><input type="text" name="subtitle" value="${isEdit ? esc(t.subtitle || '') : ''}" /></label>
    <label class="field"><span>Category *</span><select name="category">${taskOptions(TASK_CATEGORIES.map((c) => c[0]), isEdit ? t.category : 'featured', catLabels)}</select></label>
    <label class="field"><span>Token Reward (STBX)</span><input type="number" name="reward_stbx" step="0.0001" min="0" value="${isEdit ? (t.reward_stbx ?? 0) : 1}" /></label>
    <label class="field"><span>URL (opened on Start)</span><input type="text" name="url" value="${isEdit ? esc(t.url || '') : ''}" placeholder="https://t.me/..." /></label>
    <label class="field"><span>Icon</span><select name="icon">${taskOptions(TASK_ICONS, isEdit ? (t.icon || 'gift') : 'gift')}</select></label>
    <label class="field"><span>Target (per-user actions for Quests)</span><input type="number" name="target" min="1" value="${isEdit ? (t.target ?? 1) : 1}" /></label>
    <label class="field"><span>Click Limit — total clicks before task disappears</span><input type="number" name="max_clicks" min="0" step="1" value="${isEdit ? Number(t.max_clicks || 0) : 0}" /></label>
    <p class="hint" style="margin:-4px 0 6px">0 = unlimited. Example: 10 → the task is removed from the mini app automatically after 10 users claim it.</p>
    <label class="field"><span>Active</span><input type="checkbox" name="is_active" value="1"${isEdit ? checkAttr(t.is_active) : ' checked'} /></label>`;
}
function addTask() {
  openModal('Add Task', `
    <form data-endpoint="/api/admin/tasks" data-method="POST" data-fields="id:str,title:str,subtitle:str,category:str,reward_stbx:num,url:str,icon:str,target:num,max_clicks:num,is_active:bool">
      <label class="field"><span>ID (optional)</span><input type="text" name="id" placeholder="auto" /></label>
      ${taskFormHtml(null)}
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Add Task</button></div>
    </form>`);
}
async function editTask(id) {
  try {
    const d = await api('/api/admin/tasks');
    const t = (d.tasks || []).find((x) => x.id === id);
    if (!t) return;
    openModal('Edit Task ' + esc(id), `
      <form data-endpoint="/api/admin/tasks/${encodeURIComponent(id)}" data-method="PATCH" data-fields="title:str,subtitle:str,category:str,reward_stbx:num,url:str,icon:str,target:num,max_clicks:num,is_active:bool">
        ${taskFormHtml(t)}
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button></div>
      </form>`);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
function delTask(id) {
  if (confirm('Delete task ' + id + '?')) {
    api('/api/admin/tasks/' + encodeURIComponent(id), { method: 'DELETE' }).then(() => { toast('Task deleted'); refreshTab('tasks'); }).catch((e) => toast('Error: ' + e.message, 'err'));
  }
}

// ---------------- Plans ----------------
async function renderPlans() {
  const d = await api('/api/admin/plans');
  let html = '<div class="toolbar"><button class="btn btn-primary" onclick="addPlan()">Add Plan</button></div>';
  if (d.plans && d.plans.length) {
    const rows = d.plans.map((p) => {
      const runs = Number(p.validity_days || 0);
      const maxToken = Math.round(Number(p.daily_stbx || 0) * runs * 100) / 100;
      return [
        p.key,
        p.name,
        p.price_gram,
        runs + ' runs',
        p.daily_stbx,
        maxToken,
        p.badge,
        badge(p.is_active),
        p.sold_total || 0,
        p.active_now || 0,
        { __html: '<button class="btn btn-sm" onclick="editPlan(\'' + esc(p.key) + '\')">Edit</button><button class="btn btn-sm btn-red" onclick="delPlan(\'' + esc(p.key) + '\')">Del</button>' }
      ];
    });
    html += '<div class="card"><h3>Boost Plans Catalog <span class="hint">(total ' + d.plans.length + ')</span></h3>' + tableHtml(['Key', 'Name', 'Price (GRAM)', 'Runs', 'Daily STBX', 'Max Token', 'Badge', 'Active', 'Sold', 'Active Now', 'Actions'], rows) + '</div>';
  } else {
    html += '<div class="empty">No plans.</div>';
  }
  return html;
}
function addPlan() {
  openModal('Add Plan', `
    <form data-endpoint="/api/admin/plans" data-method="POST" data-fields="key:str,name:str,price_gram:num,validity_days:num,daily_stbx:num,image:str,grad:str,lip:str,btn_color:str,badge:str,sort_order:num,coming_soon:bool,is_active:bool">
      <label class="field"><span>Key (optional)</span><input type="text" name="key" placeholder="auto" /></label>
      <label class="field"><span>Name *</span><input type="text" name="name" required /></label>
      <label class="field"><span>Price (GRAM)</span><input type="number" name="price_gram" step="0.0001" /></label>
      <label class="field"><span>Validity (days)</span><input type="number" name="validity_days" value="5" /></label>
      <label class="field"><span>Daily STBX</span><input type="number" name="daily_stbx" step="0.01" /></label>
      <label class="field"><span>Image URL</span><input type="text" name="image" /></label>
      <label class="field"><span>Grad class</span><input type="text" name="grad" value="grad-emerald" /></label>
      <label class="field"><span>Lip color</span><input type="text" name="lip" value="#065F46" /></label>
      <label class="field"><span>Button color</span><input type="text" name="btn_color" value="#12A150" /></label>
      <label class="field"><span>Badge</span><input type="text" name="badge" placeholder="5 DAYS" /></label>
      <label class="field"><span>Sort order</span><input type="number" name="sort_order" value="10" /></label>
      <label class="field"><span>Coming Soon</span><input type="checkbox" name="coming_soon" value="1" /></label>
      <label class="field"><span>Active</span><input type="checkbox" name="is_active" value="1" checked /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Add Plan</button></div>
    </form>`);
}
async function editPlan(key) {
  try {
    const d = await api('/api/admin/plans');
    const p = (d.plans || []).find((x) => x.key === key);
    if (!p) return;
    openModal('Edit Plan ' + esc(key), `
      <form data-endpoint="/api/admin/plans/${encodeURIComponent(key)}" data-method="PATCH" data-fields="name:str,price_gram:num,validity_days:num,daily_stbx:num,image:str,grad:str,lip:str,btn_color:str,badge:str,sort_order:num,coming_soon:bool,is_active:bool">
        <label class="field"><span>Name</span><input type="text" name="name" value="${esc(p.name)}" /></label>
        <label class="field"><span>Price (GRAM)</span><input type="number" name="price_gram" step="0.0001" value="${p.price_gram ?? 0}" /></label>
        <label class="field"><span>Validity (days)</span><input type="number" name="validity_days" value="${p.validity_days ?? 5}" /></label>
        <label class="field"><span>Daily STBX</span><input type="number" name="daily_stbx" step="0.01" value="${p.daily_stbx ?? 0}" /></label>
        <label class="field"><span>Image URL</span><input type="text" name="image" value="${esc(p.image || '')}" /></label>
        <label class="field"><span>Grad class</span><input type="text" name="grad" value="${esc(p.grad || '')}" /></label>
        <label class="field"><span>Lip color</span><input type="text" name="lip" value="${esc(p.lip || '')}" /></label>
        <label class="field"><span>Button color</span><input type="text" name="btn_color" value="${esc(p.btn_color || '')}" /></label>
        <label class="field"><span>Badge</span><input type="text" name="badge" value="${esc(p.badge || '')}" /></label>
        <label class="field"><span>Sort order</span><input type="number" name="sort_order" value="${p.sort_order ?? 10}" /></label>
        <label class="field"><span>Coming Soon</span><input type="checkbox" name="coming_soon" value="1"${checkAttr(p.coming_soon)} /></label>
        <label class="field"><span>Active</span><input type="checkbox" name="is_active" value="1"${checkAttr(p.is_active)} /></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button></div>
      </form>`);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
function delPlan(key) {
  if (confirm('Delete plan ' + key + '?')) {
    api('/api/admin/plans/' + encodeURIComponent(key), { method: 'DELETE' }).then(() => { toast('Plan deleted'); refreshTab('plans'); }).catch((e) => toast('Error: ' + e.message, 'err'));
  }
}

// ---------------- User Plans ----------------
async function renderUserPlans() {
  const d = await api('/api/admin/user-plans');
  if (d.user_plans && d.user_plans.length) {
    const rows = d.user_plans.map((p) => {
      const runs = Number(p.validity_days || 0);
      const done = Number(p.claims_done || 0);
      const runsLeft = Math.max(0, runs - done);
      const maxToken = Math.round(Number(p.daily_stbx || 0) * runs * 100) / 100;
      return [
        p.id,
        p.telegram_id,
        p.username || '—',
        p.plan_key,
        p.price_gram,
        p.daily_stbx,
        done + '/' + runs,
        runsLeft,
        maxToken,
        badge(p.status),
        { __html: '<button class="btn btn-sm" onclick="expireUserPlan(' + p.id + ')">Expire</button>' }
      ];
    });
    return '<div class="card"><h3>User Boost Plans <span class="hint">(total ' + d.user_plans.length + ')</span></h3>' + tableHtml(['ID', 'Telegram ID', 'Username', 'Plan', 'Price (GRAM)', 'Daily STBX', 'Runs', 'Runs Left', 'Max Token', 'Status', 'Actions'], rows) + '</div>';
  }
  return '<div class="empty">No user plans.</div>';
}
async function expireUserPlan(id) {
  try {
    await api('/api/admin/user-plans/' + id + '/expire', { method: 'POST' });
    toast('Plan expired');
    refreshTab('userPlans');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ---------------- Games ----------------
async function renderGames() {
  const d = await api('/api/admin/games');
  if (d.games && d.games.length) {
    const rows = d.games.map((g) => [
      g.key,
      g.name,
      g.description,
      g.max_runs,
      g.max_reward_stbx,
      badge(g.locked),
      g.runs_today || 0,
      g.stbx_today || 0,
      { __html: '<button class="btn btn-sm" onclick="editGame(\'' + esc(g.key) + '\')">Edit</button>' }
    ]);
    return '<div class="card"><h3>Games <span class="hint">(total ' + d.games.length + ')</span></h3>' + tableHtml(['Key', 'Name', 'Description', 'Max Runs', 'Max Reward STBX', 'Locked', 'Runs Today', 'STBX Today', 'Actions'], rows) + '</div>';
  }
  return '<div class="empty">No games.</div>';
}
async function editGame(key) {
  try {
    const d = await api('/api/admin/games');
    const g = (d.games || []).find((x) => x.key === key);
    if (!g) return;
    openModal('Edit Game ' + esc(key), `
      <form data-endpoint="/api/admin/games/${encodeURIComponent(key)}" data-method="PATCH" data-fields="name:str,description:str,max_runs:num,max_reward_stbx:num,locked:bool">
        <label class="field"><span>Name</span><input type="text" name="name" value="${esc(g.name)}" /></label>
        <label class="field"><span>Description</span><textarea name="description">${esc(g.description || '')}</textarea></label>
        <label class="field"><span>Max Runs</span><input type="number" name="max_runs" value="${g.max_runs ?? 0}" /></label>
        <label class="field"><span>Max Reward STBX</span><input type="number" name="max_reward_stbx" step="0.0001" value="${g.max_reward_stbx ?? 0}" /></label>
        <label class="field"><span>Locked</span><input type="checkbox" name="locked" value="1"${checkAttr(g.locked)} /></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button></div>
      </form>`);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ---------------- Channels ----------------
async function renderChannels() {
  const d = await api('/api/admin/channels');
  let html = '<div class="toolbar"><button class="btn btn-primary" onclick="addChannel()">Add Channel</button></div>';
  if (d.channels && d.channels.length) {
    const rows = d.channels.map((c) => [
      c.id,
      c.username,
      c.title,
      c.url,
      badge(c.is_active),
      c.sort_order,
      { __html: '<button class="btn btn-sm" onclick="editChannel(\'' + esc(c.id) + '\')">Edit</button><button class="btn btn-sm btn-red" onclick="delChannel(\'' + esc(c.id) + '\')">Del</button>' }
    ]);
    html += '<div class="card"><h3>Channels</h3>' + tableHtml(['ID', 'Username', 'Title', 'URL', 'Active', 'Sort', 'Actions'], rows) + '</div>';
  } else {
    html += '<div class="empty">No channels.</div>';
  }
  return html;
}
function addChannel() {
  openModal('Add Channel', `
    <form data-endpoint="/api/admin/channels" data-method="POST" data-fields="id:str,username:str,title:str,url:str,is_active:bool,sort_order:num">
      <label class="field"><span>ID (optional)</span><input type="text" name="id" placeholder="auto" /></label>
      <label class="field"><span>Username *</span><input type="text" name="username" placeholder="channelname" /></label>
      <label class="field"><span>Title *</span><input type="text" name="title" /></label>
      <label class="field"><span>URL</span><input type="text" name="url" /></label>
      <label class="field"><span>Sort order</span><input type="number" name="sort_order" value="10" /></label>
      <label class="field"><span>Active</span><input type="checkbox" name="is_active" value="1" checked /></label>
      <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Add Channel</button></div>
    </form>`);
}
async function editChannel(id) {
  try {
    const d = await api('/api/admin/channels');
    const c = (d.channels || []).find((x) => x.id === id);
    if (!c) return;
    openModal('Edit Channel ' + esc(id), `
      <form data-endpoint="/api/admin/channels/${encodeURIComponent(id)}" data-method="PATCH" data-fields="username:str,title:str,url:str,is_active:bool,sort_order:num">
        <label class="field"><span>Username</span><input type="text" name="username" value="${esc(c.username)}" /></label>
        <label class="field"><span>Title</span><input type="text" name="title" value="${esc(c.title)}" /></label>
        <label class="field"><span>URL</span><input type="text" name="url" value="${esc(c.url || '')}" /></label>
        <label class="field"><span>Sort order</span><input type="number" name="sort_order" value="${c.sort_order ?? 0}" /></label>
        <label class="field"><span>Active</span><input type="checkbox" name="is_active" value="1"${checkAttr(c.is_active)} /></label>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button></div>
      </form>`);
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}
function delChannel(id) {
  if (confirm('Delete channel ' + id + '?')) {
    api('/api/admin/channels/' + encodeURIComponent(id), { method: 'DELETE' }).then(() => { toast('Channel deleted'); refreshTab('channels'); }).catch((e) => toast('Error: ' + e.message, 'err'));
  }
}

// ---------------- Check-in ----------------
async function renderCheckin() {
  const d = await api('/api/admin/checkin');
  const days = d.days || [];
  let rows = '';
  for (const x of days) {
    rows += '<tr><td><input type="number" name="day" class="in-day" value="' + esc(x.day) + '"></td><td><input type="number" name="reward" class="in-reward" value="' + esc(x.reward) + '" step="0.0001"></td></tr>';
  }
  return '<div class="card"><h3>Check-in Rewards <span class="hint">(day → reward)</span></h3>' +
    '<form id="checkin-form" onsubmit="return false">' +
    '<div class="table-wrap"><table><thead><tr><th>Day</th><th>Reward (STBX)</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="modal-actions"><button type="button" class="btn btn-primary" onclick="saveCheckin()">Save</button></div>' +
    '</form></div>';
}
async function saveCheckin() {
  const form = document.getElementById('checkin-form');
  if (!form) return;
  const fd = new FormData(form);
  const dayVals = fd.getAll('day');
  const rewardVals = fd.getAll('reward');
  const days = [];
  for (let i = 0; i < dayVals.length; i++) {
    days.push({ day: Number(dayVals[i]), reward: Math.max(0, Number(rewardVals[i]) || 0) });
  }
  try {
    await api('/api/admin/checkin', { method: 'PUT', body: JSON.stringify({ days }) });
    toast('Check-in rewards saved');
    refreshTab('checkin');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ---------------- Settings ----------------
async function renderSettings() {
  const d = await api('/api/admin/settings');
  const settings = d.settings || {};
  let rows = '';
  for (const [k, v] of Object.entries(settings)) {
    rows += '<tr><td data-label="Key"><input type="text" name="k" class="in-key" value="' + esc(k) + '"></td><td data-label="Value"><input type="text" name="v" value="' + esc(v) + '"></td></tr>';
  }
  return '<div class="card"><h3>Global Settings</h3>' +
    '<form id="settings-form" onsubmit="return false">' +
    '<div class="table-wrap responsive"><table><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="modal-actions"><button type="button" class="btn btn-primary" onclick="saveSettings()">Save Settings</button></div>' +
    '</form></div>';
}
async function saveSettings() {
  const form = document.getElementById('settings-form');
  if (!form) return;
  const fd = new FormData(form);
  const keys = fd.getAll('k');
  const vals = fd.getAll('v');
  const settings = {};
  for (let i = 0; i < keys.length; i++) settings[keys[i]] = (vals[i] !== undefined && vals[i] !== null) ? vals[i] : '';
  try {
    await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
    toast('Settings saved');
    refreshTab('settings');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ---------------- Broadcast ----------------
const BROADCAST_TEMPLATES = [
  {
    label: '🔥 Play & Earn',
    btn: '🎮 Play & Earn Now',
    msg: '🔥 <b>STARBX EARN IS LIVE!</b>\n\n🎮 Play arcade games, complete quick quests & stack real <b>STBX → TON</b> rewards.\n\n⚡ Your daily runs are waiting — jump in now!',
  },
  {
    label: '🎁 Daily Bonus',
    btn: '🎁 Claim Daily STBX',
    msg: '🎁 <b>FREE DAILY STBX WAITING!</b>\n\nTap in to claim your Daily Check-In streak + watch short ads for instant <b>STBX</b>.\n\n💎 1,000 STBX = 1 TON — don’t miss today!',
  },
  {
    label: '🚀 Boost Plans',
    btn: '🚀 View Boost Plans',
    msg: '🚀 <b>SUPERCHARGE YOUR EARNINGS!</b>\n\nActivate a Boost Plan (0.5 · 1 · 3 · 5 GRAM) and earn automatic daily <b>STBX</b> payouts every 24h.\n\n💰 Faster rewards, zero grind!',
  },
  {
    label: '💸 Payouts Live',
    btn: '💸 Open STARBX EARN',
    msg: '💸 <b>INSTANT TON PAYOUTS LIVE!</b>\n\nVerify your wallet once, hit <b>15 STBX</b>, and cash out straight to your TON wallet.\n\n✅ Play games. Earn real crypto.',
  },
  {
    label: '⚡ Auto-Payouts',
    btn: '⚡ Play & Cash Out',
    msg: '⚡ <b>INSTANT AUTO-PAYOUTS ARE LIVE!</b>\n\nPlay games, complete tasks &amp; get paid <b>instantly</b> straight to your Tonkeeper wallet.\n\n🎮 Play &amp; earn real money today!',
  },
  {
    label: '🎮 Games Reset',
    btn: '🎮 Play Arcade Now',
    msg: '🎮 <b>DAILY ARCADE RUNS RESET!</b>\n\nYour fresh daily runs are ready in Sky Drop, Neon Bowling &amp; Pulse Catch.\n\n🏆 Stack STBX before today resets!',
  },
  {
    label: '👥 Invite & Earn',
    btn: '👥 Invite Friends',
    msg: '👥 <b>EARN +5 STBX PER FRIEND!</b>\n\nShare your invite link and get <b>+5 STBX</b> for every friend who verifies their wallet.\n\n🚀 Unlimited referrals!',
  },
  {
    label: '🎉 Free Verify (1 Friend)',
    btn: '🎉 Verify Free Now',
    msg: '🎉 <b>FREE ACCOUNT VERIFICATION IS LIVE!</b>\n\nNo payment needed! Just invite <b>1 valid friend</b> (who plays 3 games &amp; completes 3 tasks) to verify your account &amp; unlock instant withdrawals.\n\n🎁 Plus earn <b>+5 STBX</b> bonus!',
  },
];

function applyBroadcastTemplate(idx) {
  const tpl = BROADCAST_TEMPLATES[idx];
  const form = document.getElementById('broadcast-form');
  if (!tpl || !form) return;
  const msgEl = form.querySelector('textarea[name="message"]');
  const btnEl = form.querySelector('input[name="button_text"]');
  if (msgEl) msgEl.value = tpl.msg;
  if (btnEl) btnEl.value = tpl.btn;
  toast('Template loaded: ' + tpl.label);
}

async function renderBroadcast() {
  const d = await api('/api/admin/broadcasts');
  const tplBtns = BROADCAST_TEMPLATES.map(
    (t, i) => `<button type="button" class="btn btn-ghost" style="font-size:12px;padding:6px 12px;" onclick="applyBroadcastTemplate(${i})">${esc(t.label)}</button>`
  ).join('');
  let html = '<div class="card"><h3>New Broadcast</h3>' +
    '<div style="margin-bottom:14px;"><div style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#f0abfc;margin-bottom:8px;">⚡ Quick Hype Templates</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + tplBtns + '</div></div>' +
    '<form id="broadcast-form" onsubmit="sendBroadcast(event)">' +
    '<label class="field"><span>Message *</span><textarea name="message" required></textarea></label>' +
    '<div class="form-grid">' +
    '<label class="field"><span>Audience</span><select name="audience"><option value="all">All users</option><option value="verified">Verified only</option><option value="unverified">Unverified only</option></select></label>' +
    '<label class="field"><span>Button text (optional)</span><input type="text" name="button_text" /></label>' +
    '</div>' +
    '<div class="modal-actions"><button type="submit" class="btn btn-primary">Send Broadcast</button></div></form></div>';
  if (d.broadcasts && d.broadcasts.length) {
    html += '<div class="card"><h3>Recent Broadcasts</h3>' + tableHtml(['ID', 'Audience', 'Message', 'Status', 'Sent', 'Failed', 'Targets'], (d.broadcasts || []).map((b) => [b.id, b.audience, (b.message || '').slice(0, 60), b.status, b.sent_count || 0, b.failed_count || 0, b.total_target || 0])) + '</div>';
  }
  return html;
}
async function sendBroadcast(ev) {
  ev.preventDefault();
  const form = ev.target;
  if (!form || form.tagName !== 'FORM') return;
  const fd = new FormData(form);
  const body = { message: fd.get('message') || '' };
  if (fd.has('audience')) body.audience = fd.get('audience');
  if (fd.has('button_text')) body.button_text = fd.get('button_text');
  try {
    const res = await api('/api/admin/broadcast', { method: 'POST', body: JSON.stringify(body) });
    toast('Broadcast queued: ' + (res.total_target || 0) + ' targets');
    refreshTab('broadcast');
  } catch (e) {
    toast('Error: ' + e.message, 'err');
  }
}

// ---------------- generic modal form submit ----------------
document.addEventListener('submit', async (e) => {
  const form = e.target;
  if (!form || form.tagName !== 'FORM') return;
  // forms with their own handlers
  if (form.id === 'checkin-form' || form.id === 'settings-form' || form.id === 'broadcast-form') return;
  if (!form.dataset || !form.dataset.endpoint) return;
  e.preventDefault();
  const body = collectFields(form);
  const btn = form.querySelector('button[type="submit"]');
  const oldLabel = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = 'Saving…'; }
  try {
    await api(form.dataset.endpoint, { method: form.dataset.method || 'POST', body: JSON.stringify(body) });
    closeModal();
    toast('Saved');
    if (currentTab) refreshTab(currentTab);
  } catch (err) {
    toast('Error: ' + err.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = oldLabel; }
  }
});

// ---------------- init ----------------
document.addEventListener('DOMContentLoaded', () => {
  buildNav();

  // password visibility toggle
  const pwToggle = document.getElementById('pw-toggle');
  if (pwToggle) {
    pwToggle.addEventListener('click', () => {
      const inp = document.getElementById('login-password');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      pwToggle.innerHTML = icon(show ? 'eye-off' : 'eye');
      pwToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      pwToggle.title = show ? 'Hide password' : 'Show password';
    });
  }

  const lf = document.getElementById('login-form');
  if (lf) {
    lf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = document.getElementById('login-username').value || 'admin';
      const p = document.getElementById('login-password').value;
      const errEl = document.getElementById('login-error');
      const btn = document.getElementById('login-submit');
      if (errEl) { errEl.classList.add('hidden'); errEl.textContent = ''; }
      if (btn) { btn.disabled = true; btn.textContent = 'Signing in…'; }
      try {
        await login(u, p);
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('app').classList.remove('hidden');
        buildNav();
        showTab('overview');
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
          errEl.classList.remove('shake');
          void errEl.offsetWidth;
          errEl.classList.add('shake');
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
      }
    });
  }

  const outBtn = document.getElementById('logout-btn');
  if (outBtn) outBtn.addEventListener('click', () => { logout().then(() => { }); });

  // close modal on backdrop click
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot) {
    modalRoot.addEventListener('click', (e) => { if (e.target === modalRoot) closeModal(); });
  }

  // Escape closes modal first, then the mobile sidebar
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const root = document.getElementById('modal-root');
    if (root && root.innerHTML.trim()) { closeModal(); return; }
    toggleSidebar(false);
  });

  if (token) {
    const ls = document.getElementById('login-screen');
    const app = document.getElementById('app');
    if (ls) ls.classList.add('hidden');
    if (app) app.classList.remove('hidden');
  }
  showTab('overview');
});
