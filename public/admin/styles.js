(function () {
  const css = `
/* ============================================================
   STARBOX EARN · Admin Console v2 — Cosmic Plum Theme
   ============================================================ */
:root {
  --bg: #140517;
  --panel: rgba(48, 14, 56, 0.72);
  --card: linear-gradient(165deg, rgba(88, 28, 100, 0.60) 0%, rgba(40, 11, 48, 0.88) 100%);
  --input-bg: rgba(15, 4, 20, 0.72);
  --border: rgba(255, 190, 230, 0.14);
  --border-strong: rgba(255, 190, 230, 0.28);
  --text: #ffffff;
  --muted: #c9a6d6;
  --muted-2: #9b7aa8;
  --gold: #ffcc33;
  --gold-2: #ff8a00;
  --pink: #ff69b4;
  --pink-2: #c0267d;
  --violet: #a855f7;
  --violet-2: #6d28d9;
  --emerald: #34d359;
  --emerald-2: #12a150;
  --blue: #60a5fa;
  --cyan: #22d3ee;
  --red: #fb7185;
  --amber: #fbbf24;
  --radius: 22px;
  --shadow: 0 18px 50px rgba(8, 1, 12, 0.55);
  --font: 'Rubik', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, Consolas, monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
html { color-scheme: dark; }
body {
  font-family: var(--font);
  color: var(--text);
  min-height: 100vh;
  min-height: 100dvh;
  font-size: 14px;
  line-height: 1.45;
  background-color: var(--bg);
  background-image:
    radial-gradient(ellipse 70% 50% at 12% 0%, rgba(255, 105, 180, 0.18), transparent 60%),
    radial-gradient(ellipse 60% 45% at 92% 10%, rgba(255, 204, 51, 0.12), transparent 58%),
    radial-gradient(ellipse 60% 50% at 60% 100%, rgba(168, 85, 247, 0.16), transparent 62%),
    linear-gradient(180deg, #2a0b31 0%, #1a0620 45%, #0d0310 100%);
  background-attachment: fixed;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow-x: hidden;
}
body.modal-open { overflow: hidden; }
.hidden { display: none !important; }
.mono { font-family: var(--mono); }
* { scrollbar-width: thin; scrollbar-color: rgba(255, 105, 180, 0.35) transparent; }
::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-thumb { background: rgba(255, 105, 180, 0.3); border-radius: 999px; }
::-webkit-scrollbar-track { background: transparent; }

/* ---------- Ambient orbs ---------- */
.bg-orbs { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
.orb { position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.5; }
.orb-a { width: 420px; height: 420px; left: -140px; top: -120px; background: rgba(255, 105, 180, 0.35); }
.orb-b { width: 380px; height: 380px; right: -120px; top: 8%; background: rgba(255, 170, 40, 0.28); }
.orb-c { width: 460px; height: 460px; left: 35%; bottom: -240px; background: rgba(140, 70, 255, 0.3); }

/* ---------- Top progress bar ---------- */
#top-progress { position: fixed; top: 0; left: 0; right: 0; height: 3px; z-index: 3000; opacity: 0; transition: opacity 0.2s; overflow: hidden; pointer-events: none; }
#top-progress::before { content: ""; position: absolute; top: 0; bottom: 0; width: 40%; background: linear-gradient(90deg, transparent, var(--gold), var(--pink), transparent); transform: translateX(-100%); }
body.is-loading #top-progress { opacity: 1; }
body.is-loading #top-progress::before { animation: progressSlide 1s linear infinite; }
@keyframes progressSlide { to { transform: translateX(350%); } }

/* ---------- Brand mark ---------- */
.brand-mark {
  width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex-shrink: 0;
  font-weight: 900; font-style: italic; font-size: 21px; color: #2a1200;
  background: linear-gradient(135deg, var(--gold) 0%, var(--gold-2) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45), 0 3px 0 #b45309, 0 8px 20px rgba(255, 138, 0, 0.38);
}
.brand-mark.sm { width: 46px; height: 46px; font-size: 24px; border-radius: 15px; }

/* ---------- Arcade title ---------- */
.arcade-title {
  font-family: var(--font); font-weight: 900; font-style: italic; text-transform: uppercase;
  letter-spacing: -0.02em; text-shadow: 0 3px 0 rgba(0, 0, 0, 0.25), 0 8px 22px rgba(0, 0, 0, 0.32);
}

/* ---------- Buttons ---------- */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  border: 1px solid var(--border); background: rgba(255, 255, 255, 0.07); color: var(--text);
  border-radius: 12px; padding: 10px 15px;
  font-family: var(--font); font-weight: 800; font-size: 12.5px; letter-spacing: 0.01em;
  cursor: pointer; transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.15s, border-color 0.15s, opacity 0.15s, filter 0.15s;
  white-space: nowrap; user-select: none; line-height: 1.2;
}
.btn svg { width: 15px; height: 15px; flex-shrink: 0; }
.btn:active { transform: translateY(2px) scale(0.985); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }
.btn-primary, .btn-gold {
  background: linear-gradient(135deg, var(--gold) 0%, var(--gold-2) 100%); color: #2a1200;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45), 0 4px 0 #a34a00, 0 10px 24px rgba(255, 138, 0, 0.32);
}
.btn-primary:hover, .btn-gold:hover { filter: brightness(1.06); }
.btn-primary:active, .btn-gold:active { box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45), 0 1px 0 #a34a00, 0 4px 10px rgba(255, 138, 0, 0.3); }
.btn-pink { background: linear-gradient(135deg, var(--pink) 0%, var(--pink-2) 100%); color: #fff; box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35), 0 4px 0 #76104c, 0 10px 22px rgba(192, 38, 125, 0.34); }
.btn-green { background: linear-gradient(135deg, var(--emerald) 0%, var(--emerald-2) 100%); color: #fff; box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35), 0 3px 0 #0a6331, 0 8px 18px rgba(18, 161, 80, 0.28); }
.btn-red { background: linear-gradient(135deg, #ff7a8f 0%, #e11d48 100%); color: #fff; box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.3), 0 3px 0 #881337, 0 8px 18px rgba(225, 29, 72, 0.26); }
.btn-primary, .btn-gold, .btn-pink, .btn-green, .btn-red { border-color: transparent; }
.btn-ghost { background: rgba(255, 255, 255, 0.06); color: var(--text); border-color: var(--border); }
.btn-ghost:hover { background: rgba(255, 255, 255, 0.11); border-color: var(--border-strong); }
.btn:hover:not(:disabled) { filter: brightness(1.08); }
.btn-sm { padding: 6px 11px; font-size: 11.5px; border-radius: 10px; }
.btn-sm svg { width: 13px; height: 13px; }
.btn-lg { padding: 13px 18px; font-size: 14px; border-radius: 14px; }
.btn-block { width: 100%; }
.icon-btn {
  width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center;
  border-radius: 12px; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.06);
  color: var(--text); cursor: pointer; transition: background 0.15s, border-color 0.15s; flex-shrink: 0;
}
.icon-btn:hover { background: rgba(255, 255, 255, 0.12); border-color: var(--border-strong); }
.icon-btn svg { width: 19px; height: 19px; }

/* ---------- Inputs ---------- */
input, select, textarea {
  width: 100%; background: var(--input-bg); border: 1px solid var(--border); color: var(--text);
  border-radius: 12px; padding: 10px 13px; font-family: var(--font); font-size: 13.5px; font-weight: 500;
  outline: none; transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
}
input::placeholder, textarea::placeholder { color: var(--muted-2); }
input:focus, select:focus, textarea:focus { border-color: var(--pink); box-shadow: 0 0 0 3px rgba(255, 105, 180, 0.18); background: rgba(15, 4, 20, 0.92); }
select {
  appearance: none; -webkit-appearance: none; cursor: pointer; padding-right: 34px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23c9a6d6' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 12px center;
}
select option { background: #240a29; color: #fff; }
textarea { min-height: 96px; resize: vertical; }
input[type="checkbox"] { width: 20px; height: 20px; accent-color: var(--gold); padding: 0; flex-shrink: 0; cursor: pointer; box-shadow: none; }
label.field { display: block; margin-bottom: 13px; }
label.field > span { display: block; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin-bottom: 6px; }
label.field:has(> input[type="checkbox"]) {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 9px 12px; border: 1px solid var(--border); border-radius: 12px; background: rgba(15, 4, 20, 0.45); cursor: pointer;
}
label.field:has(> input[type="checkbox"]) > span { margin-bottom: 0; }

/* ---------- Login ---------- */
#login-screen { min-height: 100vh; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 28px 20px; position: relative; z-index: 1; }
.login-shell { width: 100%; max-width: 1040px; display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 44px; align-items: center; }
.brand-lockup { display: inline-flex; align-items: center; gap: 12px; font-weight: 900; font-style: italic; letter-spacing: 0.03em; font-size: 15px; text-transform: uppercase; margin-bottom: 26px; }
.brand-lockup em { color: var(--gold); }
.login-hero h1 { font-size: clamp(38px, 5vw, 62px); line-height: 0.98; margin-bottom: 18px; }
.login-hero h1 span { background: linear-gradient(100deg, var(--gold) 0%, var(--pink) 55%, var(--violet) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: none; }
.login-hero p { color: var(--muted); font-size: 15px; max-width: 470px; line-height: 1.6; margin-bottom: 24px; }
.login-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.05); font-size: 12px; font-weight: 700; color: var(--text); }
.chip svg { width: 13px; height: 13px; color: var(--gold); }
.login-card {
  background: linear-gradient(165deg, rgba(88, 28, 100, 0.78) 0%, rgba(30, 8, 38, 0.94) 100%);
  border: 1px solid var(--border-strong); border-radius: 28px; padding: 34px 30px;
  box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, 0.16); backdrop-filter: blur(18px);
}
.login-card-head { margin-bottom: 22px; }
.login-card-head .brand-mark { margin-bottom: 14px; }
.login-card-head h2 { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
.login-card-head p { color: var(--muted); font-size: 13px; margin-top: 4px; }
.input-wrap { position: relative; }
.input-wrap input { padding-right: 46px; }
.pw-toggle { position: absolute; top: 50%; right: 6px; transform: translateY(-50%); width: 34px; height: 34px; display: grid; place-items: center; background: transparent; border: none; color: var(--muted); cursor: pointer; border-radius: 9px; }
.pw-toggle:hover { color: var(--text); background: rgba(255, 255, 255, 0.08); }
.pw-toggle svg { width: 18px; height: 18px; }
.login-error { color: #ffb3c0; font-size: 12.5px; font-weight: 600; background: rgba(244, 63, 94, 0.14); border: 1px solid rgba(244, 63, 94, 0.35); padding: 9px 12px; border-radius: 10px; margin: 4px 0 12px; }
.login-foot { text-align: center; margin-top: 18px; font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted-2); font-weight: 700; }
.shake { animation: shake 0.35s ease; }
@keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }

/* ---------- App layout ---------- */
#app { display: flex; min-height: 100vh; min-height: 100dvh; position: relative; z-index: 1; }
.sidebar-backdrop { display: none; }
aside {
  width: 270px; flex-shrink: 0; position: sticky; top: 0; height: 100vh; height: 100dvh; overflow-y: auto;
  padding: 20px 14px 16px; display: flex; flex-direction: column;
  background: linear-gradient(180deg, rgba(60, 16, 68, 0.88) 0%, rgba(24, 6, 30, 0.95) 100%);
  border-right: 1px solid var(--border); backdrop-filter: blur(20px); z-index: 80;
}
.side-brand { display: flex; align-items: center; gap: 11px; padding: 4px 8px 18px; border-bottom: 1px solid var(--border); margin-bottom: 8px; }
.side-brand strong { font-size: 14px; font-weight: 900; font-style: italic; letter-spacing: 0.02em; display: block; text-transform: uppercase; }
.side-brand strong em { color: var(--gold); }
.side-brand small { font-size: 10px; color: var(--pink); font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.side-close { display: none; margin-left: auto; width: 36px; height: 36px; }

#nav { flex: 1; padding-top: 2px; }
.nav-group { font-size: 9.5px; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; color: var(--muted-2); padding: 14px 12px 6px; }
.nav-item {
  width: 100%; display: flex; align-items: center; gap: 11px; background: transparent;
  border: 1px solid transparent; color: var(--muted); padding: 10px 12px; border-radius: 13px;
  font-family: var(--font); font-weight: 700; font-size: 13.5px; cursor: pointer; margin-bottom: 2px;
  text-align: left; transition: all 0.16s ease; position: relative;
}
.nav-item svg { width: 18px; height: 18px; flex-shrink: 0; opacity: 0.85; }
.nav-item:hover { background: rgba(255, 255, 255, 0.06); color: var(--text); }
.nav-item.active {
  background: linear-gradient(135deg, rgba(255, 105, 180, 0.22), rgba(168, 85, 247, 0.2));
  border-color: rgba(255, 140, 200, 0.38); color: #fff;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 6px 18px rgba(192, 38, 125, 0.22);
}
.nav-item.active svg { color: var(--gold); opacity: 1; }
.nav-item.active::before {
  content: ""; position: absolute; left: -14px; top: 20%; bottom: 20%; width: 3px;
  border-radius: 0 4px 4px 0; background: linear-gradient(180deg, var(--gold), var(--pink));
}
.side-foot { margin-top: auto; padding-top: 14px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px; }
.side-status { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 13px; background: rgba(52, 211, 89, 0.08); border: 1px solid rgba(52, 211, 89, 0.2); }
.side-status strong { display: block; font-size: 12px; font-weight: 800; }
.side-status small { display: block; font-size: 10.5px; color: var(--muted); }
.live-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--emerald); box-shadow: 0 0 0 0 rgba(52, 211, 89, 0.6); animation: pulseDot 2s infinite; flex-shrink: 0; }
@keyframes pulseDot {
  0% { box-shadow: 0 0 0 0 rgba(52, 211, 89, 0.55); }
  70% { box-shadow: 0 0 0 7px rgba(52, 211, 89, 0); }
  100% { box-shadow: 0 0 0 0 rgba(52, 211, 89, 0); }
}

main { flex: 1; min-width: 0; padding: 26px 32px 70px; }
.topbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 22px; flex-wrap: wrap; }
.topbar-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
.topbar h2 { font-size: 25px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; }
.topbar-sub { color: var(--muted); font-size: 12.5px; margin-top: 3px; }
.topbar-right { display: flex; align-items: center; gap: 10px; }
.menu-btn { display: none; }
.admin-chip { display: flex; align-items: center; gap: 9px; padding: 5px 12px 5px 6px; border-radius: 999px; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.05); }
.admin-chip .avatar { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-weight: 900; font-size: 13px; color: #2a1200; background: linear-gradient(135deg, var(--gold), var(--pink)); }
.admin-chip strong { display: block; font-size: 12px; font-weight: 800; line-height: 1.1; }
.admin-chip small { display: block; font-size: 10px; color: var(--muted); }
#refresh-btn.spinning svg { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* ---------- Hero banner (overview) ---------- */
.hero-card {
  position: relative; overflow: hidden; border-radius: 26px; padding: 26px 28px; margin-bottom: 16px;
  display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap;
  background: linear-gradient(120deg, #5a1a66 0%, #7a1f6d 38%, #3d1263 72%, #240a3d 100%);
  border: 1px solid rgba(255, 190, 230, 0.24);
  box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, 0.2);
}
.hero-card::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 85% 10%, rgba(255, 204, 51, 0.32), transparent 45%), radial-gradient(circle at 10% 100%, rgba(255, 105, 180, 0.28), transparent 50%); pointer-events: none; }
.hero-card::after { content: ""; position: absolute; right: -40px; top: -50px; width: 200px; height: 200px; border-radius: 50%; border: 26px solid rgba(255, 255, 255, 0.05); pointer-events: none; }
.hero-copy { position: relative; z-index: 1; min-width: 0; }
.hero-eyebrow { display: inline-flex; align-items: center; gap: 7px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #ffe9b0; background: rgba(0, 0, 0, 0.22); padding: 5px 11px; border-radius: 999px; margin-bottom: 10px; }
.hero-card h3 { font-size: clamp(22px, 3vw, 32px); line-height: 1.05; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -0.02em; text-shadow: 0 3px 0 rgba(0, 0, 0, 0.22); }
.hero-card h3 span { color: var(--gold); }
.hero-card p { color: rgba(255, 255, 255, 0.78); font-size: 13px; margin-top: 8px; }
.hero-actions { position: relative; z-index: 1; display: flex; gap: 8px; flex-wrap: wrap; }

/* ---------- Cards & grids ---------- */
.grid { display: grid; gap: 14px; margin-bottom: 16px; }
.g-4 { grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); }
.g-3 { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.g-2 { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
.card {
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius);
  padding: 18px 20px; box-shadow: 0 10px 30px rgba(8, 1, 12, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
}
.card + .card { margin-top: 16px; }
.card h3 { font-size: 14.5px; font-weight: 800; margin-bottom: 13px; display: flex; align-items: center; justify-content: space-between; gap: 8px; letter-spacing: -0.01em; flex-wrap: wrap; }
.kv { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: rgba(255, 190, 230, 0.1); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; }
.kv-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 14px; background: rgba(24, 7, 30, 0.72); }
.kv-k { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); }
.kv-v { font-size: 13px; font-weight: 700; text-align: right; overflow-wrap: anywhere; }
.card h3 .hint { font-weight: 600; margin-top: 0; }
.card.kpi { position: relative; overflow: hidden; padding: 17px 18px 16px; transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease; }
.card.kpi:hover { transform: translateY(-3px); border-color: var(--border-strong); box-shadow: 0 18px 40px rgba(8, 1, 12, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1); }
.card.kpi::after { content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; background: var(--tone, linear-gradient(90deg, var(--gold), var(--gold-2))); opacity: 0.92; }
.kpi-top { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; }
.kpi-ico { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: var(--tone-soft, rgba(255, 204, 51, 0.14)); color: var(--tone-color, var(--gold)); flex-shrink: 0; }
.kpi-ico svg { width: 17px; height: 17px; }
.kpi-label { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); }
.kpi-val { font-family: var(--mono); font-size: 25px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; overflow-wrap: anywhere; }
.kpi-sub { font-size: 11.5px; color: var(--muted); margin-top: 5px; }
.tone-gold { --tone: linear-gradient(90deg, #ffcc33, #ff8a00); --tone-soft: rgba(255, 204, 51, 0.14); --tone-color: #ffcc33; }
.tone-pink { --tone: linear-gradient(90deg, #ff69b4, #c0267d); --tone-soft: rgba(255, 105, 180, 0.15); --tone-color: #ff8fc6; }
.tone-violet { --tone: linear-gradient(90deg, #a855f7, #6d28d9); --tone-soft: rgba(168, 85, 247, 0.16); --tone-color: #c084fc; }
.tone-emerald { --tone: linear-gradient(90deg, #34d359, #12a150); --tone-soft: rgba(52, 211, 89, 0.14); --tone-color: #4ade80; }
.tone-blue { --tone: linear-gradient(90deg, #60a5fa, #2563eb); --tone-soft: rgba(96, 165, 250, 0.15); --tone-color: #7dd3fc; }
.tone-cyan { --tone: linear-gradient(90deg, #22d3ee, #0891b2); --tone-soft: rgba(34, 211, 238, 0.14); --tone-color: #67e8f9; }
.tone-amber { --tone: linear-gradient(90deg, #fbbf24, #d97706); --tone-soft: rgba(251, 191, 36, 0.15); --tone-color: #fcd34d; }
.tone-red { --tone: linear-gradient(90deg, #fb7185, #e11d48); --tone-soft: rgba(251, 113, 133, 0.15); --tone-color: #fda4af; }

/* ---------- Badges ---------- */
.badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; white-space: nowrap; border: 1px solid transparent; }
.badge i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; display: inline-block; }
.b-green { background: rgba(52, 211, 89, 0.14); color: #4ade80; border-color: rgba(52, 211, 89, 0.3); }
.b-red { background: rgba(251, 113, 133, 0.14); color: #fda4af; border-color: rgba(251, 113, 133, 0.32); }
.b-amber { background: rgba(251, 191, 36, 0.14); color: #fcd34d; border-color: rgba(251, 191, 36, 0.3); }
.b-blue { background: rgba(96, 165, 250, 0.14); color: #93c5fd; border-color: rgba(96, 165, 250, 0.3); }
.b-violet { background: rgba(168, 85, 247, 0.16); color: #d8b4fe; border-color: rgba(168, 85, 247, 0.32); }
.b-gray { background: rgba(148, 163, 184, 0.14); color: #cbd5e1; border-color: rgba(148, 163, 184, 0.24); }

/* ---------- Tables ---------- */
.table-wrap { overflow-x: auto; border-radius: 16px; border: 1px solid var(--border); background: rgba(15, 4, 20, 0.42); -webkit-overflow-scrolling: touch; }
table { width: 100%; border-collapse: collapse; min-width: 640px; }
.table-wrap:not(.responsive) table { min-width: 0; }
th, td { padding: 11px 13px; text-align: left; border-bottom: 1px solid rgba(255, 190, 230, 0.09); font-size: 12.5px; vertical-align: middle; }
th { background: rgba(255, 255, 255, 0.045); font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); white-space: nowrap; }
tbody tr:last-child td { border-bottom: none; }
tbody tr { transition: background 0.12s; }
tbody tr:hover td { background: rgba(255, 105, 180, 0.06); }
td .btn + .btn { margin-left: 6px; }

/* ---------- Toolbar / forms ---------- */
.toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; margin-bottom: 14px; }
.toolbar .field { margin-bottom: 0; min-width: 170px; }
.toolbar .grow { flex: 1; min-width: 200px; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.form-grid .field { margin-bottom: 0; }
.hint { font-size: 11px; color: var(--muted); margin-top: 4px; font-weight: 500; }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.empty { color: var(--muted); font-size: 13px; padding: 34px 18px; text-align: center; border: 1px dashed var(--border); border-radius: 16px; background: rgba(255, 255, 255, 0.02); }
.empty::before { content: "✦"; display: grid; place-items: center; width: 42px; height: 42px; margin: 0 auto 10px; border-radius: 14px; background: linear-gradient(135deg, rgba(255, 204, 51, 0.18), rgba(255, 105, 180, 0.16)); color: var(--gold); font-size: 18px; }
.in-day { width: 80px; }
.in-reward { width: 130px; }
.in-key { width: 220px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; flex-wrap: wrap; }

/* ---------- Tabs & loading ---------- */
.tab-section.tab-in { animation: fadeUp 0.28s ease; }
.tab-section.is-loading { opacity: 0.45; pointer-events: none; transition: opacity 0.15s; }
@keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } }
.sk-wrap { display: flex; flex-direction: column; gap: 14px; }
.sk-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 14px; }
.sk { position: relative; overflow: hidden; background: rgba(255, 255, 255, 0.055); border-radius: 18px; border: 1px solid var(--border); }
.sk::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, rgba(255, 255, 255, 0.09) 50%, transparent 80%); transform: translateX(-100%); animation: shimmer 1.4s infinite; }
.sk-kpi { height: 112px; }
.sk-bar { height: 44px; }
.sk-card { height: 280px; }
@keyframes shimmer { to { transform: translateX(100%); } }

/* ---------- Modal ---------- */
.modal-overlay {
  position: fixed; inset: 0; background: rgba(8, 1, 12, 0.72); backdrop-filter: blur(8px);
  display: flex; align-items: center; justify-content: center; padding: 20px; z-index: 1000; animation: fadeIn 0.18s ease;
}
.modal-overlay:empty { display: none; }
.modal {
  background: linear-gradient(165deg, rgba(84, 26, 96, 0.96) 0%, rgba(32, 8, 40, 0.98) 100%);
  border: 1px solid var(--border-strong); border-radius: 24px; padding: 22px; width: 100%; max-width: 560px;
  max-height: 90vh; max-height: 90dvh; overflow-y: auto;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.16);
  animation: modalPop 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.modal h3 { font-size: 17px; font-weight: 800; letter-spacing: -0.01em; }
.modal-close { width: 34px; height: 34px; border-radius: 10px; }
.modal-close svg { width: 16px; height: 16px; }
.modal form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.modal form label.field { margin-bottom: 0; }
.modal form label.field:has(textarea), .modal form .modal-actions { grid-column: 1 / -1; }
.modal form .modal-actions { margin-top: 4px; }
@keyframes fadeIn { from { opacity: 0; } }
@keyframes modalPop { from { opacity: 0; transform: translateY(14px) scale(0.97); } }

/* ---------- Toast ---------- */
#toast-root { position: fixed; bottom: 20px; right: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 2000; max-width: calc(100vw - 32px); }
.toast {
  display: flex; align-items: center; gap: 9px; background: linear-gradient(160deg, rgba(84, 26, 96, 0.96), rgba(32, 8, 40, 0.98));
  border: 1px solid var(--border-strong); border-radius: 14px; padding: 11px 15px; font-size: 12.5px; font-weight: 700;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55); min-width: 200px; animation: toastIn 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.toast::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--gold); flex-shrink: 0; }
.toast.ok::before { background: var(--emerald); }
.toast.err::before { background: var(--red); }
.toast.warn::before { background: var(--amber); }
@keyframes toastIn { from { opacity: 0; transform: translateY(10px) scale(0.96); } }

/* ============================================================
   RESPONSIVE — Tablet & mobile drawer
   ============================================================ */
@media (max-width: 1024px) {
  aside {
    position: fixed; left: 0; top: 0; bottom: 0; height: 100vh; height: 100dvh; width: 284px;
    transform: translateX(-105%); transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
    box-shadow: 20px 0 60px rgba(0, 0, 0, 0.5); padding-top: max(20px, env(safe-area-inset-top));
    padding-bottom: max(16px, env(safe-area-inset-bottom));
  }
  #app.sidebar-open aside { transform: translateX(0); }
  .sidebar-backdrop {
    display: block; position: fixed; inset: 0; background: rgba(8, 1, 12, 0.65); backdrop-filter: blur(4px);
    opacity: 0; pointer-events: none; transition: opacity 0.25s; z-index: 70;
  }
  #app.sidebar-open .sidebar-backdrop { opacity: 1; pointer-events: auto; }
  .side-close { display: inline-flex; }
  .menu-btn { display: inline-flex; }
  main { padding: 0 18px 84px; }
  .topbar {
    position: sticky; top: 0; z-index: 60; margin: 0 -18px 18px; padding: 12px 18px;
    background: rgba(20, 5, 23, 0.82); backdrop-filter: blur(16px); border-bottom: 1px solid var(--border);
  }
  .topbar h2 { font-size: 20px; }
}

/* ============================================================
   RESPONSIVE — Phones
   ============================================================ */
@media (max-width: 720px) {
  main { padding: 0 12px 84px; }
  .topbar { margin: 0 -12px 14px; padding: 10px 12px; }
  .topbar h2 { font-size: 18px; }
  .topbar-sub { display: none; }
  .admin-chip { display: none; }
  .hide-sm { display: none; }
  .grid { gap: 10px; margin-bottom: 12px; }
  .g-4, .g-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .g-2 { grid-template-columns: 1fr; }
  .sk-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .card { padding: 15px 14px; border-radius: 18px; }
  .card.kpi { padding: 13px 12px 12px; }
  .kpi-val { font-size: 20px; }
  .kpi-ico { width: 27px; height: 27px; border-radius: 9px; }
  .kpi-ico svg { width: 15px; height: 15px; }
  .kpi-label { font-size: 9.5px; }
  .kpi-sub { font-size: 10.5px; }
  .hero-card { padding: 20px 18px; border-radius: 20px; gap: 14px; }
  .hero-card h3 { font-size: 23px; }
  .hero-actions { width: 100%; }
  .hero-actions .btn { flex: 1; }

  /* Tables collapse into stacked cards */
  .table-wrap.responsive { border: none; background: transparent; overflow: visible; border-radius: 0; }
  .table-wrap.responsive table { min-width: 0; display: block; }
  .table-wrap.responsive thead { display: none; }
  .table-wrap.responsive tbody { display: flex; flex-direction: column; gap: 9px; }
  .table-wrap.responsive tr { display: block; background: rgba(15, 4, 20, 0.5); border: 1px solid var(--border); border-radius: 16px; padding: 9px 13px; }
  .table-wrap.responsive td {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 6.5px 0; border-bottom: 1px dashed rgba(255, 190, 230, 0.1); font-size: 12.5px; text-align: right; word-break: break-word;
  }
  .table-wrap.responsive tr:hover td { background: transparent; }
  .table-wrap.responsive td:last-child { border-bottom: none; }
  .table-wrap.responsive td::before { content: attr(data-label); font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted-2); text-align: left; flex-shrink: 0; }
  .table-wrap.responsive td input { width: auto; flex: 1; min-width: 0; text-align: left; }
  .table-wrap.responsive td.cell-actions { flex-direction: column; align-items: stretch; gap: 6px; padding-top: 9px; }
  .table-wrap.responsive td.cell-actions::before { display: none; }
  .kv { grid-template-columns: 1fr; }
  .card + .card { margin-top: 12px; }
  .table-wrap.responsive td.cell-actions .btn { width: 100%; padding: 9px 12px; font-size: 12px; }
  .table-wrap.responsive td.cell-actions .btn + .btn { margin-left: 0; }

  .toolbar { gap: 8px; }
  .toolbar .field, .toolbar .grow { min-width: 0; flex: 1 1 100%; }
  .toolbar .btn { flex: 1; }
  .form-grid { grid-template-columns: 1fr; }

  /* Bottom-sheet modals */
  .modal-overlay { align-items: flex-end; padding: 0; }
  .modal {
    max-width: 100%; border-radius: 24px 24px 0 0; max-height: 92vh; max-height: 92dvh;
    padding: 18px 16px calc(20px + env(safe-area-inset-bottom));
    border-bottom: none; animation: sheetUp 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  .modal form { grid-template-columns: 1fr; gap: 10px; }
  .modal-head { margin-bottom: 12px; }
  .modal-actions .btn { flex: 1; }
  @keyframes sheetUp { from { opacity: 0; transform: translateY(40px); } }

  /* Toasts */
  #toast-root { left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); align-items: stretch; max-width: none; }
  .toast { min-width: 0; }

  /* Login stacks */
  .login-shell { grid-template-columns: 1fr; gap: 22px; max-width: 420px; }
  .login-hero { text-align: center; }
  .login-hero .brand-lockup { margin-bottom: 14px; }
  .login-hero h1 { font-size: 32px; margin-bottom: 10px; }
  .login-hero p { font-size: 13px; margin-bottom: 14px; }
  .login-chips { justify-content: center; }
  .login-card { padding: 24px 20px; border-radius: 24px; }

  .in-key { width: 118px; }
  .in-reward { width: 100px; }
}

@media (max-width: 600px) {
  .login-hero p, .login-chips { display: none; }
  .login-hero h1 { font-size: 28px; margin-bottom: 0; }
  .login-hero .brand-lockup { margin-bottom: 10px; }
}

@media (max-width: 380px) {
  .kpi-val { font-size: 18px; }
  .hero-card h3 { font-size: 20px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
}
`;
  const s = document.createElement('style');
  s.textContent = css;
  document.head.appendChild(s);
})();
