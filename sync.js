/* sync.js — login + sinkron ke Google Sheets. Dipasang tanpa mengubah kode utama index.html. */
(function () {
'use strict';
if (window.__syncOnce) return; window.__syncOnce = true;
const API_URL = 'https://script.google.com/macros/s/AKfycbyIH9HAuGJ0j_ZKeuUwTBY7meaHBoMSJySf3QbdW4t8FNscGjPhiMoiiZ_szi8nn0Sp/exec';
const SK = 'scan-resi-sess';
let sess = null; try { sess = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) {}
const admin = () => !!sess && sess.role === 'admin';
const pendN = () => scans.filter(x => x.p).length;
const GUD = ['Jakarta', 'Surabaya'], GKEY = 'scan-resi-g';
const viewer = () => !!sess && (sess.role === 'admin' || sess.role === 'spv');
const isSpv = () => !!sess && sess.role === 'spv';
const curG = () => { if (!sess) return ''; if (sess.role === 'user' || (isSpv() && sess.gudang !== 'Semua')) return sess.gudang || ''; try { return localStorage.getItem(GKEY) || 'Semua'; } catch (e) { return 'Semua'; } };
let lastErr = '', lastPull = 0, stat = null;

// ---------- ekspedisi tambahan ----------
// JNE YES & JNE Cargo digabung ke JNE (aturan deteksi nomor resi tetap, hanya nama kelompoknya yang disatukan)
const ALIAS = { 'JNE YES': 'JNE', 'JNE Cargo': 'JNE' };
RULES.forEach(r => { if (ALIAS[r[0]]) r[0] = ALIAS[r[0]]; });
for (let i = CARRIERS.length - 1; i >= 0; i--) if (ALIAS[CARRIERS[i]]) CARRIERS.splice(i, 1);
// Sentral Cargo: 11 angka berawalan 001 (contoh 00107682912). Tambah ekspedisi baru lain di sini dengan cara yang sama.
const EXTRA = [['Sentral Cargo', /^001\d{8}$/]];
EXTRA.forEach(([n, re]) => { if (!CARRIERS.includes(n)) CARRIERS.push(n); if (!RULES.some(r => r[0] === n)) RULES.push([n, re]); });
scans.forEach(x => { const c = detectCarrier(String(x.r)); if (c !== UNKNOWN && c !== x.c) x.c = c; });

// ---------- gaya ----------
const st = document.createElement('style');
st.textContent = '.ov{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
  '.ov .sheet{max-height:90vh;overflow:auto}.ov h2{color:var(--text)!important}' +
  '.ov select{font:inherit;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px}' +
  '.ov .err{color:var(--bad);font-size:13px;min-height:1em}' +
  '.ov .urow{display:flex;gap:6px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)}.ov .urow span{flex:1}' +
  '.ov .urow button{padding:3px 8px;font-size:12px}#who{text-align:center;font-size:12px;color:var(--muted);margin-top:6px}';
document.head.appendChild(st);
const st2 = document.createElement('style'); st2.textContent = '.spv #list button{display:none!important}'; document.head.appendChild(st2);
// ---------- tema tampilan elegan ----------
const th = document.createElement('style');
th.textContent = `
:root{--bg:#f6f5f2;--card:#ffffff;--text:#1a1c22;--muted:#8b8d96;--line:#ebe9e4;--pri:#1f2937;--btn-fg:#ffffff;--gold:#b08d57;
  --sh:0 1px 2px rgba(20,24,40,.04),0 10px 32px rgba(20,24,40,.06);
  --ok:#047857;--okbg:#e3f3ec;--warn:#a16207;--warnbg:#fbf1da;--bad:#b91c1c;--badbg:#fbe7e7}
@media (prefers-color-scheme:dark){:root{--bg:#0d0e11;--card:#17181d;--text:#f1efe9;--muted:#8e909a;--line:#262831;--pri:#e6d8b8;--btn-fg:#14151a;--gold:#d4b97f;
  --sh:0 1px 2px rgba(0,0,0,.3),0 12px 36px rgba(0,0,0,.4);--ok:#4ade80;--okbg:#10291d;--warn:#fbbf24;--warnbg:#33260a;--bad:#f87171;--badbg:#341313}}
html,body{background:var(--bg)}
body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,system-ui,sans-serif;letter-spacing:-.005em;color:var(--text)}
#app{padding-left:14px;padding-right:14px}
button{border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);box-shadow:none;font-weight:600;transition:transform .12s,background .2s}
button:active{transform:scale(.97)}
button.pri{background:var(--pri);border-color:var(--pri);color:var(--btn-fg);box-shadow:0 4px 14px rgba(20,24,40,.18)}
button.danger{color:var(--bad)}
input,select{border:1px solid var(--line);border-radius:12px;padding:10px 12px;outline:none;transition:border-color .15s,box-shadow .15s}
input:focus,select:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(176,141,87,.18)}
header h1{font-family:"Iowan Old Style","Palatino Linotype",Georgia,serif;font-size:21px;font-weight:600;letter-spacing:.01em;color:var(--text);background:none;-webkit-text-fill-color:currentColor}
header h1::after{content:"";display:block;width:26px;height:2px;background:var(--gold);margin-top:3px;border-radius:2px}
header input[type=date]{font-weight:600}
#camWrap{border-radius:18px;box-shadow:var(--sh)}
.aim{background:rgba(212,185,127,.95);box-shadow:0 0 12px rgba(212,185,127,.85);height:1.5px}
.camctl button{border:0;border-radius:10px;backdrop-filter:blur(8px)}
#btnHw.on{background:var(--okbg);border-color:transparent;color:var(--ok)}
.banner{border:1px solid var(--line);border-radius:16px;padding:12px 16px;box-shadow:var(--sh)}
.banner strong{font-size:18px;font-weight:700;letter-spacing:-.01em}
.banner span{font-size:13px;opacity:.85}
.banner.idle{background:var(--card);color:var(--muted)}
.banner.idle strong{color:var(--text)}
.banner.ok{background:#047857;border-color:#047857;color:#fff}
.banner.dup,.banner.bad{background:#b91c1c;border-color:#b91c1c;color:#fff}
.banner.unk{background:#a16207;border-color:#a16207;color:#fff}
.stats{gap:10px}
.stat{border:1px solid var(--line);border-radius:16px;padding:10px 12px;box-shadow:var(--sh)}
.stat small{font-size:10.5px;font-weight:600;letter-spacing:.09em;text-transform:uppercase}
.stat b{font-size:26px;font-weight:700;letter-spacing:-.02em}
.stat.main{background:var(--pri);border-color:var(--pri);color:var(--btn-fg)}
.stat.main small{color:var(--btn-fg);opacity:.7}
.stat.main b{font-size:34px}
.tabs{background:transparent;padding:0;border-radius:0;gap:18px;border-bottom:1px solid var(--line);margin-bottom:8px}
.tabs button{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);padding:8px 2px;flex:none;font-weight:600}
.tabs button.on{color:var(--text);border-bottom-color:var(--gold)}
#panel{border:1px solid var(--line);border-radius:16px;box-shadow:var(--sh)}
th{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;padding:11px 10px;font-weight:600}
td{padding:11px 10px}
tbody tr:last-child td{border-bottom:0}
tfoot td{border-top:1px solid var(--line);background:rgba(176,141,87,.08);font-size:15px}
#list li{padding:10px 12px}
#list .b{font-weight:600;padding:2px 9px}
#list button{border:0;background:transparent}
footer{gap:10px}
footer button{border-radius:14px;padding:13px 8px;font-size:14px}
footer button:not(.pri){color:var(--text)}
#menu{border:1px solid var(--line);border-radius:14px;box-shadow:0 16px 44px rgba(15,23,42,.22);padding:6px}
#menu button{border:0;border-radius:10px;background:none;font-weight:500}
#modal,.ov{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);background:rgba(15,17,24,.5)}
.sheet{border-radius:22px;border:1px solid var(--line);box-shadow:0 28px 70px rgba(15,23,42,.35);padding:24px}
.ov h2,#rsTitle{font-family:"Iowan Old Style","Palatino Linotype",Georgia,serif;font-size:23px;font-weight:600;letter-spacing:.01em}
#who{display:table;margin:8px auto 0;padding:5px 14px;border-radius:99px;background:var(--card);border:1px solid var(--line);font-weight:500;font-size:12px}
#ver{opacity:.5}
`;
document.head.appendChild(th);


function overlay(html) {
  const o = document.createElement('div'); o.className = 'ov';
  o.innerHTML = '<div class="sheet">' + html + '</div>';
  o.addEventListener('click', e => e.stopPropagation());   // jangan ganggu fokus scanner fisik
  document.body.appendChild(o); return o;
}

// ---------- panggilan server ----------
async function call(b) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);   // jangan menggantung selamanya
  try {
    const r = await fetch(API_URL, { method: 'POST', signal: ctl.signal, body: JSON.stringify(Object.assign({ tok: sess && sess.tok, g: curG() }, b)) });
    const j = await r.json();
    if (j.err === 'auth') { sess = null; try { localStorage.removeItem(SK); } catch (e) {} showLogin('Sesi habis, silakan masuk lagi'); throw new Error('auth'); }
    if (j.g && sess && sess.role !== 'admin' && sess.gudang !== j.g) { sess.gudang = j.g; try { localStorage.setItem(SK, JSON.stringify(sess)); } catch (e) {} }
    return j;
  } finally { clearTimeout(tm); }
}

// ---------- login ----------
let lg = null;
function showLogin(msg) {
  if (lg) { lg.querySelector('.err').textContent = msg || ''; return; }
  lg = overlay('<h2>Masuk</h2><p style="color:var(--muted)">Pakai nama & password dari admin</p>' +
    '<input id="lgN" placeholder="Nama" autocomplete="username" autocapitalize="none" autocorrect="off">' +
    '<input id="lgP" type="password" placeholder="Password" autocomplete="current-password">' +
    '<div class="err"></div><button id="lgGo" class="pri" type="button">Masuk</button>');
  const err = lg.querySelector('.err'); err.textContent = msg || '';
  const btn = lg.querySelector('#lgGo'), N = lg.querySelector('#lgN'), P = lg.querySelector('#lgP');
  const go = async () => {
    const n = N.value.trim(), p = P.value; if (!n || !p) return;
    btn.disabled = true; err.textContent = '';
    try {
      const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ a: 'login', n, p }) });
      const j = await r.json();
      if (!j.ok) err.textContent = j.err || 'Gagal masuk';
      else {
        sess = { tok: j.tok, name: j.name, role: j.role, gudang: j.gudang || '' };
        try { localStorage.setItem(SK, JSON.stringify(sess)); } catch (e) {}
        lg.remove(); lg = null; afterLogin(); return;
      }
    } catch (e) { err.textContent = 'Tidak bisa terhubung ke server. Cek internet.'; }
    btn.disabled = false;
  };
  btn.onclick = go;
  [N, P].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }));
  setTimeout(() => N.focus(), 50);
}
function claim() { if (isSpv() || (admin() && curG() === 'Semua')) return; scans.forEach(x => { if (!x.u && x.c !== UNKNOWN) { x.u = sess.name; x.p = 1; x.g = curG(); } }); }
function afterLogin() {
  scans = scans.filter(x => !x.u || x.u === sess.name);   // data sisa user lain di perangkat ini dibuang
  claim(); reindex(); save(); ui(); render();
  flush().then(() => pull(viewDay)); pullKeys();
}
async function doLogout() {
  await flush();
  if (pendN() && !confirm(pendN() + ' scan belum terkirim ke server dan akan hilang. Tetap keluar?')) return;
  sess = null; try { localStorage.removeItem(SK); } catch (e) {}
  scans = []; reindex(); dirty = true; saveNow(); render(); ui(); showLogin();
}

// ---------- sinkron ----------
let busy = false;
function dupMsg(x, s) {
  banner('dup', 'DOUBLE SCAN! ' + x.r, 'Sudah discan oleh ' + s.by + ' · ' + s.t);
  beep('dup'); vibrate([200, 80, 200, 80, 200]);
}
async function flush() {
  if (busy || !sess) return; busy = true;
  try {
    for (;;) {
      scans.forEach(x => { if (x.p && x.c === UNKNOWN) delete x.p; });
      const items = scans.filter(x => x.p && (!admin() || x.g === curG())).slice(0, 100);
      if (!items.length) break;
      const j = await call({ a: 'add', items: items.map(x => ({ id: x.id, r: x.r, c: x.c, d: x.d, t: x.t, s: x.s })) });
      if (!j.ok || !j.res) { lastErr = j.err || 'server'; break; }
      lastErr = '';
      let progressed = false;
      items.forEach(x => {
        const s = j.res[x.id]; if (!s) return; progressed = true;
        if (s.s === 'dup') { scans = scans.filter(y => y.id !== x.id); dupMsg(x, s); }
        else delete x.p;
      });
      reindex(); save(); render();
      if (!progressed) break;
    }
  } catch (e) { if (!e || e.message !== 'auth') lastErr = (e && e.name === 'AbortError') ? 'server lambat' : 'offline'; } finally { busy = false; }
}
async function pull(day) {
  if (!sess) return false;
  try {
    const j = await call({ a: 'list', d: day });
    if (!j.ok) return false;
    const pend = new Set(scans.filter(x => x.p).map(x => x.id));
    scans = scans.filter(x => x.p || (day !== 'all' && x.d !== day)).concat(j.rows.filter(r => !pend.has(r.id)).map(r => Object.assign(r, { c: ALIAS[r.c] || r.c })));
    lastPull = Date.now(); reindex(); save(); render(); pullStats(); return true;
  } catch (e) { return false; }
}

// ---------- hook ke fungsi aplikasi ----------
const _add = addResi;
addResi = function (code) {
  if (!sess) return;
  if (isSpv()) { banner('bad', 'Akun supervisor hanya untuk melihat', 'Tidak bisa scan dengan akun ini'); beep('unk'); return; }
  if (admin() && curG() === 'Semua') { banner('bad', 'Pilih gudang dulu', 'Admin harus memilih Jakarta atau Surabaya sebelum scan'); beep('unk'); return; }
  const rk = dateKey(new Date()) + '|' + code, rm = remote.get(rk);
  if (rm && !idx.has(rk)) { dupMsg({ r: code }, { by: rm.by, t: rm.t }); return; }   // sudah ada di server → langsung bunyi
  const n = scans.length; _add(code);
  if (scans.length > n) { const x = scans[scans.length - 1]; x.u = sess.name; x.p = 1; x.g = curG(); save(); flush(); }
};
const _render = render;
render = function () { _render(); applyStat(); renderPet(); who(); };
const statOk = () => viewer() && stat && stat.d === viewDay && stat.g === curG();
function applyStat() {       // admin: angka utama dari server (ringan), bukan dihitung dari daftar resi
  if (!statOk()) return;
  $('tTotal').textContent = stat.t; $('tSiang').textContent = stat.s; $('tSore').textContent = stat.o;
  const cm = {};
  Object.keys(stat.c).forEach(n => { const k = ALIAS[n] || n, a = cm[k] = cm[k] || { Siang: 0, Sore: 0 }; a.Siang += stat.c[n].Siang; a.Sore += stat.c[n].Sore; });
  const names = CARRIERS.concat(Object.keys(cm).filter(n => !CARRIERS.includes(n)));
  $('rekapBody').innerHTML = names.map(n => {
    const a = cm[n] || { Siang: 0, Sore: 0 }, t = a.Siang + a.Sore;
    return '<tr class="' + (t ? '' : 'zero') + '"><td>' + esc(n) + '</td><td>' + a.Siang + '</td><td>' + a.Sore + '</td><td><b>' + t + '</b></td></tr>';
  }).join('');
  $('rekapFoot').innerHTML = '<tr><td>TOTAL</td><td>' + stat.s + '</td><td>' + stat.o + '</td><td>' + stat.t + '</td></tr>';
}
async function pullStats() {
  if (!viewer()) return false;
  const d = viewDay, g = curG();
  try {
    const j = await call({ a: 'stats', d });
    if (!j.ok || !j.stat) return false;
    stat = Object.assign(j.stat, { d, g }); lastPull = Date.now(); render(); return true;
  } catch (e) { return false; }
}
// ---------- pencarian di Daftar Scan ----------
const sBox = document.createElement('div');
sBox.style.cssText = 'position:sticky;top:0;z-index:3;background:var(--card);padding:8px 10px;border-bottom:1px solid var(--line)';
sBox.innerHTML = '<input id="qList" type="search" placeholder="Cari resi / petugas / ekspedisi…" autocomplete="off" autocapitalize="characters" spellcheck="false" style="width:100%"><div id="qCnt" style="font-size:12px;color:var(--muted);margin-top:4px;min-height:1em"></div>';
$('listBox').prepend(sBox);
const qv = () => ($('qList').value || '').trim().toUpperCase().replace(/\s+/g, '');
$('qList').addEventListener('input', () => render());
const _rl = renderList;
renderList = function (day) {
  const q = qv();
  const rows = q ? day.filter(x => (String(x.r) + (x.u || '') + (x.c || '')).toUpperCase().replace(/\s+/g, '').includes(q)) : day;
  $('qCnt').textContent = q ? rows.length + ' hasil dari ' + day.length + ' scan' : '';
  _rl(rows);
  if (!viewer()) return;
  document.querySelectorAll('#list li').forEach(li => {
    const b = li.querySelector('[data-del]'); if (!b) return;
    const x = scans.find(s => s.id === b.dataset.del), sm = li.querySelector('.r small');
    if (x && x.u && sm) sm.textContent += ' · ' + x.u + (x.g && curG() === 'Semua' ? ' · ' + x.g : '');
  });
};
const _ex = exportXls;
exportXls = async function (all) {
  await flush(); await pull(all ? 'all' : viewDay);
  const u = new Map(scans.map(x => [x.d + '|' + x.r, [x.u || '', x.g || '']]));
  const ok = typeof XLSX !== 'undefined', oa = ok && XLSX.utils.aoa_to_sheet;
  if (ok) XLSX.utils.aoa_to_sheet = function (a) {      // tambah kolom Petugas di sheet Detail
    if (a && a[0] && a[0][0] === 'No' && a[0][5] === 'No Resi') a = a.map((r, i) => r.concat(i ? (u.get(r[1] + '|' + r[5]) || ['', '']) : ['Petugas', 'Gudang']));
    return oa.call(this, a);
  };
  try { _ex(all); } finally { if (ok) XLSX.utils.aoa_to_sheet = oa; }
};

// ---------- peringatan cepat ----------
// Popup besar saat DOUBLE (lokal, antar akun, maupun hasil dari server)
let dupEl = null, dupT = null;
function dupPopup(main, sub) {
  if (dupEl) dupEl.remove(); clearTimeout(dupT);
  dupEl = document.createElement('div');
  dupEl.style.cssText = 'position:fixed;inset:0;z-index:90;background:rgba(185,28,28,.96);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:24px;font-family:inherit';
  dupEl.innerHTML = '<div style="font-size:44px;font-weight:800">DOUBLE!</div><div style="font-size:22px;font-weight:700;word-break:break-all">' +
    esc(String(main).replace(/^DOUBLE SCAN!\s*/, '')) + '</div><div style="font-size:16px;opacity:.95">' + esc(sub || '') + '</div><div style="font-size:12px;opacity:.7;margin-top:10px">ketuk untuk tutup</div>';
  const close = () => { if (dupEl) { dupEl.remove(); dupEl = null; } clearTimeout(dupT); };
  dupEl.addEventListener('click', e => { e.stopPropagation(); close(); });
  document.body.appendChild(dupEl);
  dupT = setTimeout(close, 2500);
}
const _banner = banner;
banner = function (kind, main, sub) { _banner(kind, main, sub); if (kind === 'dup') dupPopup(main, sub); };

// 1) Suara lebih pendek & langsung bunyi (sebelumnya dup ±2 detik)
speak = function (text, delayMs) {
  try {
    if (!('speechSynthesis' in window)) return;
    setTimeout(() => {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (VOICE) u.voice = VOICE;
      u.lang = VOICE ? VOICE.lang : 'id-ID'; u.rate = 1.4; u.pitch = 1.15; u.volume = 1;
      speechSynthesis.speak(u);
    }, delayMs);
  } catch (e) {}
};
beep = function (kind) {
  if (!soundOn) return;
  try {
    if (kind === 'ok') { tone(900, 0, .07, 'triangle', .9); tone(1400, .08, .1, 'triangle', .9); }
    else if (kind === 'dup') { tone(220, 0, .16, 'sawtooth', .9); tone(160, .17, .2, 'sawtooth', .9); speak('Sudah discan', 250); }
    else { tone(700, 0, .12, 'square', .5); speak('Tidak dikenal', 80); }
  } catch (e) {}
};
// 2) Kode yang sama baru dihitung lagi setelah hilang dari kamera 0,9 detik (sebelumnya 1,5 detik)
onDecode = function (code) {
  const now = Date.now(), last = seen.get(code);
  seen.set(code, now);
  if (last && now - last < 900) return;
  if (seen.size > 200) for (const [k, v] of seen) if (now - v > 5000) seen.delete(k);
  handleCode(code);
};
// 3) Cek double lintas petugas langsung di HP (tanpa nunggu server): daftar resi hari ini ditarik berkala
const remote = new Map();
let kCur = 1, kDay = '', kFull = 0, kBusy = false;
async function pullKeys() {
  if (!sess || kBusy || document.visibilityState !== 'visible') return;
  kBusy = true;
  try {
    const d = dateKey(new Date()), now = Date.now();
    const full = d !== kDay || now - kFull > 60000;           // tiap 60 dtk / ganti hari: tarik ulang penuh
    const j = await call({ a: 'keys', d, from: full ? 1 : kCur });
    if (!j.ok || !j.keys) return;
    if (j.reset) { kDay = ''; return; }                       // baris di sheet berkurang → tarik ulang penuh
    if (full) { remote.clear(); kDay = d; kFull = now; }
    j.keys.forEach(k => remote.set(d + '|' + k[0], { by: k[1], t: k[2] }));
    kCur = j.n;
  } catch (e) {} finally { kBusy = false; }
}
setInterval(pullKeys, 3000);

// ---------- tema yang diatur admin (berlaku untuk semua) ----------
const TK = 'scan-resi-theme', HEX = /^#[0-9a-f]{6}$/i;
let themeV = '0', bgEl = null;
const themeSt = document.createElement('style'); document.head.appendChild(themeSt);
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
function applyTheme(t, img) {
  t = t || {}; const v = []; let css = '';
  if (HEX.test(t.bg || '')) v.push('--bg:' + t.bg);
  if (HEX.test(t.card || '')) v.push('--card:' + t.card);
  if (HEX.test(t.text || '')) v.push('--text:' + t.text);
  if (HEX.test(t.accent || '')) v.push('--pri:' + t.accent, '--gold:' + t.accent, '--btn-fg:' + (lum(t.accent) > .6 ? '#111111' : '#ffffff'));
  if (v.length) css += ':root{' + v.join(';') + ';--muted:color-mix(in srgb,var(--text) 55%,var(--card));--line:color-mix(in srgb,var(--text) 13%,var(--card))}';
  if (img && /^data:image\//.test(img)) {
    if (!bgEl) { bgEl = document.createElement('div'); bgEl.style.cssText = 'position:fixed;inset:0;z-index:-1;background-size:cover;background-position:center;background-repeat:no-repeat'; document.body.prepend(bgEl); }
    const d = Math.max(0, Math.min(80, Number(t.dim) || 0)) / 100;
    bgEl.style.backgroundImage = 'linear-gradient(rgba(0,0,0,' + d + '),rgba(0,0,0,' + d + ')),url("' + img + '")'; bgEl.style.display = 'block';
    css += 'html{background:var(--bg)}body{background:transparent!important}.tabs{background:var(--card);padding:0 14px;border-radius:14px}';
  } else if (bgEl) bgEl.style.display = 'none';
  themeSt.textContent = css;
}
function saveThemeCache(ver, t, img) { themeV = ver; try { localStorage.setItem(TK, JSON.stringify({ v: ver, t, i: img })); } catch (e) {} }
async function loadTheme() {
  try {
    const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ a: 'theme', v: themeV }) });
    const j = await r.json(); if (!j.ok || j.same) return;
    applyTheme(j.theme, j.img); saveThemeCache(j.ver, j.theme, j.img);
  } catch (e) {}
}
try { const c = JSON.parse(localStorage.getItem(TK) || 'null'); if (c) { themeV = c.v || '0'; applyTheme(c.t, c.i); } } catch (e) {}
loadTheme(); setInterval(loadTheme, 120000);

function readImg(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('File tidak terbaca'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('Gambar tidak terbaca'));
      im.onload = () => {
        const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        let q = .72, d = c.toDataURL('image/jpeg', q);
        while (d.length > 600000 && q > .3) { q -= .1; d = c.toDataURL('image/jpeg', q); }
        d.length > 850000 ? rej(new Error('Gambar terlalu besar, pilih yang lebih kecil')) : res(d);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function openTheme() {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(TK) || 'null') || {}; } catch (e) {}
  const t0 = saved.t || {}, cs = getComputedStyle(document.documentElement);
  const col = (k, v, fb) => HEX.test(t0[k] || '') ? t0[k] : (HEX.test(cs.getPropertyValue(v).trim()) ? cs.getPropertyValue(v).trim() : fb);
  const o = overlay('<h2>Tampilan</h2><p style="color:var(--muted);font-size:13px">Berlaku untuk semua pengguna setelah disimpan.</p>' +
    '<label>Warna utama (tombol, kartu Total)</label><input type="color" id="tA" style="height:44px;padding:3px">' +
    '<label>Warna latar halaman</label><input type="color" id="tB" style="height:44px;padding:3px">' +
    '<label>Warna kartu</label><input type="color" id="tC" style="height:44px;padding:3px">' +
    '<label>Warna teks</label><input type="color" id="tD" style="height:44px;padding:3px">' +
    '<label>Gambar latar (dari galeri / file)</label><input type="file" id="tF" accept="image/*">' +
    '<label>Gelapkan gambar: <b id="tdv"></b>%</label><input type="range" id="tR" min="0" max="80">' +
    '<button id="tClr" type="button">Hapus gambar latar</button><div class="err" style="color:var(--text)"></div>' +
    '<button id="tSave" class="pri" type="button">Simpan untuk semua</button><button id="tRst" type="button">Kembalikan tampilan awal</button><button id="tX" type="button">Tutup</button>');
  const $o = id => o.querySelector(id), msg = m => { $o('.err').textContent = m; };
  $o('#tA').value = col('accent', '--pri', '#1f2937'); $o('#tB').value = col('bg', '--bg', '#f6f5f2');
  $o('#tC').value = col('card', '--card', '#ffffff'); $o('#tD').value = col('text', '--text', '#1a1c22');
  $o('#tR').value = Number(t0.dim == null ? 35 : t0.dim); $o('#tdv').textContent = $o('#tR').value;
  let mode = 'keep', newImg = '';
  const cur = () => ({ accent: $o('#tA').value, bg: $o('#tB').value, card: $o('#tC').value, text: $o('#tD').value, dim: Number($o('#tR').value) });
  const img = () => mode === 'set' ? newImg : mode === 'clear' ? '' : (saved.i || '');
  const preview = () => { $o('#tdv').textContent = $o('#tR').value; applyTheme(cur(), img()); };
  ['#tA', '#tB', '#tC', '#tD', '#tR'].forEach(i => $o(i).addEventListener('input', preview));
  $o('#tF').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { msg('Memproses gambar…'); newImg = await readImg(f); mode = 'set'; msg(''); preview(); } catch (x) { msg(x.message); } };
  $o('#tClr').onclick = () => { mode = 'clear'; newImg = ''; preview(); };
  $o('#tX').onclick = () => { applyTheme(saved.t, saved.i); o.remove(); };
  const send = async (theme, body, label) => {
    msg('Menyimpan…');
    try {
      const j = await call(Object.assign({ a: 'theme_set', theme }, body));
      if (!j.ok) { msg(j.err || 'Gagal'); return; }
      const im = body.clear ? '' : (body.img || saved.i || '');
      saved = { v: j.ver, t: theme, i: im }; saveThemeCache(j.ver, theme, im); applyTheme(theme, im); mode = 'keep'; msg(label);
    } catch (x) { msg('Gagal terhubung ke server'); }
  };
  $o('#tSave').onclick = () => send(cur(), { img: mode === 'set' ? newImg : undefined, clear: mode === 'clear' }, '✓ Tersimpan, berlaku untuk semua');
  $o('#tRst').onclick = () => { if (confirm('Kembalikan warna dan gambar ke tampilan awal untuk semua pengguna?')) send({}, { clear: true }, '✓ Dikembalikan ke tampilan awal'); };
  preview();
}

// ---------- UI tambahan ----------
const w = document.createElement('div'); w.id = 'who'; $('ver').before(w);
function who() {
  if (!sess) { w.textContent = ''; return; }
  const p = pendN(), g = curG();
  let t = '👤 ' + sess.name + ' (' + (admin() ? 'admin' : isSpv() ? 'supervisor' : 'user') + ')' + (!admin() && g ? ' · 📍 ' + g : '');
  t += p ? ' · ⏳ ' + p + ' belum terkirim' + (lastErr ? ' (⚠ ' + lastErr + ')' : '') : ' · ✓ tersinkron';
  if (viewer() && lastPull) t += ' · 🔄 ' + new Date(lastPull).toTimeString().slice(0, 8);
  w.textContent = t;
}
function mk(id, txt, fn) {
  const b = document.createElement('button'); b.id = id; b.type = 'button'; b.textContent = txt;
  b.onclick = () => { $('menu').hidden = true; fn(); }; $('menu').appendChild(b); return b;
}
mk('mUsers', '👥 Kelola pengguna', openUsers);
mk('mImp', '📥 Import dari Excel', openImport);
mk('mTheme', '🎨 Tampilan', openTheme);
mk('mPass', '🔑 Ganti password saya', async () => {
  const p = prompt('Password baru (min 4 karakter):'); if (!p) return;
  try { const j = await call({ a: 'upass', p }); alert(j.ok ? 'Password diganti' : (j.err || 'Gagal')); } catch (e) { alert('Gagal terhubung'); }
});
mk('mRef', '🔄 Segarkan data', () => { flush().then(() => pull(viewDay)); });
mk('mOut', '🚪 Keluar', doLogout);
const gs = document.createElement('select'); gs.id = 'gSel'; gs.style.cssText = 'flex:none;margin-bottom:8px;font-weight:600';
gs.innerHTML = '<option value="Semua">📍 Semua gudang</option>' + GUD.map(g => '<option value="' + g + '">📍 Gudang ' + g + '</option>').join('');
document.querySelector('.stats').before(gs);
gs.onchange = () => {
  try { localStorage.setItem(GKEY, gs.value); } catch (e) {}
  remote.clear(); kDay = ''; claim(); who();
  pull(viewDay).then(pullKeys);
};

const tb = document.createElement('button'); tb.id = 'tabPet'; tb.type = 'button'; tb.textContent = 'Per Petugas'; tb.hidden = true;
document.querySelector('.tabs').appendChild(tb);
const pb = document.createElement('div'); pb.id = 'petBox'; pb.hidden = true;
pb.innerHTML = '<table><thead><tr><th>Petugas</th><th>Siang</th><th>Sore</th><th>Total</th></tr></thead><tbody id="petBody"></tbody></table>';
$('panel').appendChild(pb);
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  pb.hidden = b !== tb;
  if (b === tb) {
    $('rekapBox').hidden = true; $('listBox').hidden = true;
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === tb));
    renderPet();
  }
}));
function renderPet() {
  if (pb.hidden) return;
  let g = {};
  if (statOk()) g = stat.p;
  else scans.filter(x => x.d === viewDay).forEach(x => { const k = x.u || '-'; (g[k] = g[k] || { Siang: 0, Sore: 0 })[x.s]++; });
  const ks = Object.keys(g).sort();
  $('petBody').innerHTML = ks.length ? ks.map(k => '<tr><td>' + esc(k) + '</td><td>' + g[k].Siang + '</td><td>' + g[k].Sore + '</td><td><b>' + (g[k].Siang + g[k].Sore) + '</b></td></tr>').join('')
    : '<tr><td colspan="4" class="empty">Belum ada scan</td></tr>';
}
function ui() {
  gs.hidden = !viewer() || (isSpv() && sess.gudang !== 'Semua'); if (viewer()) gs.value = curG();
  [...gs.options].forEach(o => { o.hidden = false; });
  document.body.classList.toggle('spv', isSpv());
  ['btnCam', 'manual', 'btnHw'].forEach(id => { const e = $(id); if (e) e.style.display = isSpv() ? 'none' : ''; });
  if (isSpv()) banner('idle', 'Mode lihat', 'Akun supervisor: memantau gudang ' + (sess.gudang === 'Semua' ? 'Jakarta & Surabaya' : sess.gudang));
  $('mUsers').hidden = !admin(); $('mImp').hidden = !admin(); $('mTheme').hidden = !admin(); $('mReset').hidden = !admin(); tb.hidden = !viewer();
  who();
}

async function openImport() {
  let us = []; try { const j = await call({ a: 'ulist' }); us = (j.users || []).filter(u => u.peran !== 'admin'); } catch (e) {}
  const o = overlay('<h2>Import dari Excel</h2><p style="color:var(--muted);font-size:13px">Pilih file Excel hasil export aplikasi (sheet Detail). Resi yang sudah ada di server dilewati.</p>' +
    '<input id="imF" type="file" accept=".xlsx,.xls" multiple>' +
    '<select id="imG">' + GUD.map(g => '<option>Gudang ' + g + '</option>').join('') + '</select>' +
    '<select id="imU"><option value="">Petugas: ikut kolom Petugas di file</option>' + us.map(u => '<option value="' + esc(u.nama) + '">Petugas: ' + esc(u.nama) + '</option>').join('') + '</select>' +
    '<div class="err" style="white-space:pre-line;color:var(--text)"></div><button id="imGo" class="pri" type="button">Import</button><button id="imX" type="button">Tutup</button>');
  const msg = t => { o.querySelector('.err').textContent = t; }, btn = o.querySelector('#imGo');
  o.querySelector('#imX').onclick = () => o.remove();
  btn.onclick = async () => {
    const files = [...o.querySelector('#imF').files], g = o.querySelector('#imG').value.replace('Gudang ', ''), u = o.querySelector('#imU').value;
    if (!files.length) { msg('Pilih file Excel dulu'); return; }
    if (typeof XLSX === 'undefined') { msg('Library Excel belum termuat, cek internet'); return; }
    let added = 0, exist = 0, bad = 0; btn.disabled = true;
    try {
      for (const f of files) {
        msg('Membaca ' + f.name + '…');
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const ws = wb.Sheets['Detail'] || wb.Sheets[wb.SheetNames[wb.SheetNames.length - 1]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
        const hi = rows.findIndex(r => r.some(c => String(c).trim() === 'No Resi'));
        if (hi < 0) { bad += rows.length; continue; }
        const H = rows[hi].map(c => String(c).trim()), ix = n => H.indexOf(n), items = [];
        rows.slice(hi + 1).forEach(r => {
          const resi = String(r[ix('No Resi')] || '').trim().toUpperCase().replace(/\s+/g, ''), d = String(r[ix('Tanggal')] || '').trim(), t = String(r[ix('Jam')] || '00:00:00').trim();
          const c = detectCarrier(resi);
          if (!resi || c === UNKNOWN || !/^\d{4}-\d{2}-\d{2}$/.test(d)) { bad++; return; }
          const hh = parseInt(t.slice(0, 2), 10);
          items.push({ r: resi, d, t, s: (isNaN(hh) || hh < SPLIT_HOUR) ? 'Siang' : 'Sore', c, u: u || (ix('Petugas') >= 0 ? String(r[ix('Petugas')] || '').trim() : '') });
        });
        for (let i = 0; i < items.length; i += 300) {
          const j = await call({ a: 'import', g, u, items: items.slice(i, i + 300) });
          if (!j.ok) throw new Error(j.err || 'gagal');
          added += j.added; exist += j.exist; bad += j.invalid;
          msg('Mengirim ' + f.name + ' … ' + Math.min(i + 300, items.length) + '/' + items.length);
        }
      }
      msg('Selesai.\nDitambahkan: ' + added + '\nSudah ada di server: ' + exist + '\nDilewati (bukan resi / tanggal salah): ' + bad);
      pull(viewDay);
    } catch (e) { msg('Gagal: ' + (e && e.message || e)); }
    btn.disabled = false;
  };
}

async function openUsers() {
  const o = overlay('<h2>Kelola Pengguna</h2><div id="ul">Memuat…</div>' +
    '<input id="nN" placeholder="Nama baru" autocapitalize="none"><input id="nP" placeholder="Password (min 4)">' +
    '<select id="nR"><option value="user">user (pekerja)</option><option value="spv">supervisor (lihat saja)</option><option value="admin">admin</option></select>' +
    '<select id="nG">' + GUD.map(g => '<option>' + g + '</option>').join('') + '<option value="Semua">Semua gudang (khusus supervisor)</option></select>' +
    '<div class="err"></div><button id="nAdd" class="pri" type="button">Tambah pengguna</button><button id="nX" type="button">Tutup</button>');
  const err = o.querySelector('.err'), ul = o.querySelector('#ul');
  async function load() {
    try {
      const j = await call({ a: 'ulist' });
      ul.innerHTML = j.users.map(u => '<div class="urow"><span><b>' + esc(u.nama) + '</b> · ' + (u.peran === 'spv' ? 'supervisor' : esc(u.peran)) + '</span>' +
        (u.peran === 'admin' ? '' : '<select data-gs="' + esc(u.nama) + '">' + GUD.concat(u.peran === 'spv' ? ['Semua'] : []).map(g => '<option' + (g === u.gudang ? ' selected' : '') + '>' + g + '</option>').join('') + '</select>') +
        '<button data-pw="' + esc(u.nama) + '">Reset PW</button><button class="danger" data-rm="' + esc(u.nama) + '">Hapus</button></div>').join('');
    } catch (e) { ul.textContent = 'Gagal memuat'; }
  }
  o.addEventListener('click', async e => {
    const t = e.target; err.textContent = '';
    try {
      if (t.id === 'nX') { o.remove(); return; }
      if (t.id === 'nAdd') {
        const j = await call({ a: 'uadd', n: o.querySelector('#nN').value, p: o.querySelector('#nP').value, r: o.querySelector('#nR').value, g: o.querySelector('#nG').value });
        if (!j.ok) err.textContent = j.err; else { o.querySelector('#nN').value = ''; o.querySelector('#nP').value = ''; load(); }
      } else if (t.dataset.rm) {
        if (confirm('Hapus pengguna ' + t.dataset.rm + '? (data scan-nya tetap ada)')) { const j = await call({ a: 'udel', n: t.dataset.rm }); if (!j.ok) err.textContent = j.err; load(); }
      } else if (t.dataset.pw) {
        const p = prompt('Password baru untuk ' + t.dataset.pw + ' (min 4 karakter):');
        if (p) { const j = await call({ a: 'upass', n: t.dataset.pw, p }); err.textContent = j.ok ? '' : j.err; if (j.ok) alert('Password diganti'); }
      }
    } catch (x) { err.textContent = 'Gagal terhubung ke server'; }
  });
  o.addEventListener('change', async e => {
    const t = e.target; if (!t.dataset || !t.dataset.gs) return;
    try { const j = await call({ a: 'ugud', n: t.dataset.gs, g: t.value }); err.textContent = j.ok ? '' : j.err; } catch (x) { err.textContent = 'Gagal terhubung ke server'; }
  });
  load();
}

// ---------- reset & hapus ikut ke server ----------
$('rsGo').addEventListener('click', () => {      // capture: jalan sebelum handler asli membersihkan input
  if (!admin() || $('rsInput').value.trim().toUpperCase() !== 'RESET') return;
  const d = viewDay;
  call({ a: 'delday', d }).then(j => { if (!j.ok) banner('bad', 'Reset di server gagal', j.err || ''); })
    .catch(() => banner('bad', 'Reset di server gagal', 'Data di spreadsheet belum terhapus'));
}, true);
$('list').addEventListener('click', e => {
  const id = e.target.dataset && e.target.dataset.del; if (!id) return;
  const g = (scans.find(x => x.id === id) || {}).g;
  setTimeout(() => { if (!scans.some(x => x.id === id)) call({ a: 'del', id, g }).catch(() => {}); }, 50);
}, true);
$('viewDate').addEventListener('change', () => pull(viewDay));

setInterval(flush, 10000);
setInterval(() => { if (viewer() && document.visibilityState === 'visible') pullStats(); }, 30000);   // angka utama tiap 30 detik
setInterval(() => { if (viewer() && document.visibilityState === 'visible') pull(viewDay); }, 60000);  // detail lengkap tiap 1 menit
const wake = () => { if (sess && document.visibilityState === 'visible') { flush().then(() => pull(viewDay)); pullKeys(); } };
document.addEventListener('visibilitychange', wake); window.addEventListener('focus', wake);   // admin: pantau live
window.addEventListener('online', flush);

try { $('ver').textContent += ' · sync v8 (cari)'; } catch (e) {}
if (sess) { claim(); save(); ui(); render(); flush().then(() => pull(viewDay)); pullKeys(); }
else { ui(); showLogin(); render(); }
})();
