/* sync.js — login + sinkron ke Google Sheets. Dipasang tanpa mengubah kode utama index.html. */
(function () {
'use strict';
const API_URL = 'https://script.google.com/macros/s/AKfycbyIH9HAuGJ0j_ZKeuUwTBY7meaHBoMSJySf3QbdW4t8FNscGjPhiMoiiZ_szi8nn0Sp/exec';
const SK = 'scan-resi-sess';
let sess = null; try { sess = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) {}
const admin = () => !!sess && sess.role === 'admin';
const pendN = () => scans.filter(x => x.p).length;

// ---------- gaya ----------
const st = document.createElement('style');
st.textContent = '.ov{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
  '.ov .sheet{max-height:90vh;overflow:auto}.ov h2{color:var(--text)!important}' +
  '.ov select{font:inherit;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px}' +
  '.ov .err{color:var(--bad);font-size:13px;min-height:1em}' +
  '.ov .urow{display:flex;gap:6px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)}.ov .urow span{flex:1}' +
  '.ov .urow button{padding:3px 8px;font-size:12px}#who{text-align:center;font-size:12px;color:var(--muted);margin-top:6px}';
document.head.appendChild(st);
// ---------- tema tampilan modern ----------
const th = document.createElement('style');
th.textContent = `
:root{--bg:#f4f6fb;--card:#ffffff;--text:#0f172a;--muted:#64748b;--line:#e6e9f2;--pri:#5b5bf0;
  --grad:linear-gradient(135deg,#6366f1 0%,#7c5cf5 55%,#9b5cf6 100%);--shadow:0 6px 24px rgba(30,41,90,.08);--shadow-pri:0 8px 20px rgba(99,102,241,.35);
  --ok:#059669;--okbg:#d1fae5;--warn:#b45309;--warnbg:#fef3c7;--bad:#dc2626;--badbg:#fee2e2}
@media (prefers-color-scheme:dark){:root{--bg:#0a0c14;--card:#141926;--text:#eef1f8;--muted:#8d97ad;--line:#232a3d;--pri:#8b8dfa;
  --shadow:0 6px 24px rgba(0,0,0,.45);--shadow-pri:0 8px 22px rgba(99,102,241,.35);--ok:#34d399;--okbg:#0d3326;--warn:#fbbf24;--warnbg:#3a2a08;--bad:#f87171;--badbg:#3f1414}}
html,body{background:var(--bg)}
body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,system-ui,sans-serif;letter-spacing:-.01em;
  background:radial-gradient(900px 380px at 50% -120px,rgba(124,92,245,.16),transparent 70%),var(--bg)}
#app{padding-left:12px;padding-right:12px}
button{border:0;border-radius:14px;background:var(--card);box-shadow:0 1px 3px rgba(30,41,90,.10);font-weight:600;transition:transform .12s,box-shadow .2s}
button:active{transform:scale(.96)}
button.pri{background:var(--grad);color:#fff;box-shadow:var(--shadow-pri)}
button.danger{color:var(--bad)}
input,select{border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;outline:none;transition:border-color .15s,box-shadow .15s}
input:focus,select:focus{border-color:var(--pri);box-shadow:0 0 0 4px rgba(99,102,241,.18)}
header h1{font-size:19px;font-weight:800;letter-spacing:-.03em;background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
header input[type=date]{font-weight:600}
#camWrap{border-radius:20px;box-shadow:var(--shadow)}
.aim{background:rgba(52,211,153,.95);box-shadow:0 0 14px rgba(16,185,129,.9)}
.camctl button{border-radius:12px;backdrop-filter:blur(8px)}
#btnHw{border-radius:14px}
#btnHw.on{background:var(--okbg);color:var(--ok);box-shadow:none}
.banner{border:0;border-radius:18px;padding:12px 16px;box-shadow:var(--shadow);transition:background .2s}
.banner strong{font-size:19px;font-weight:800;letter-spacing:-.02em}
.banner span{font-size:13px;opacity:.9}
.banner.idle{background:var(--card);color:var(--muted)}
.banner.idle strong{color:var(--text)}
.banner.ok{background:linear-gradient(135deg,#34d399,#059669);color:#fff;box-shadow:0 8px 20px rgba(5,150,105,.35)}
.banner.dup,.banner.bad{background:linear-gradient(135deg,#f87171,#dc2626);color:#fff;box-shadow:0 8px 20px rgba(220,38,38,.4)}
.banner.unk{background:linear-gradient(135deg,#fbbf24,#d97706);color:#fff;box-shadow:0 8px 20px rgba(217,119,6,.35)}
.stats{gap:10px}
.stat{border:0;border-radius:18px;padding:10px 12px;box-shadow:var(--shadow)}
.stat small{font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
.stat b{font-size:26px;font-weight:800;letter-spacing:-.03em}
.stat.main{background:var(--grad);box-shadow:var(--shadow-pri)}
.stat.main b{font-size:34px}
.tabs{background:rgba(120,130,170,.14);padding:4px;border-radius:16px;gap:4px}
.tabs button{border:0;background:transparent;box-shadow:none;border-radius:12px;color:var(--muted);padding:8px 6px}
.tabs button.on{background:var(--card);color:var(--pri);box-shadow:0 2px 8px rgba(30,41,90,.14)}
#panel{border:0;border-radius:18px;box-shadow:var(--shadow)}
th{font-size:11px;letter-spacing:.06em;text-transform:uppercase;padding:10px}
td{padding:11px 10px}
tbody tr:last-child td{border-bottom:0}
tfoot td{background:rgba(99,102,241,.08);color:var(--pri);font-size:15px}
#list li{padding:10px 12px}
#list .b{font-weight:700;padding:3px 9px}
#list button{box-shadow:none;background:transparent}
footer{gap:10px}
footer button{border-radius:16px;padding:12px 8px;font-size:14px}
footer button:not(.pri){background:var(--card);color:var(--pri)}
#menu{border:0;border-radius:16px;box-shadow:0 14px 40px rgba(15,23,42,.28);padding:6px}
#menu button{border-radius:12px;box-shadow:none;background:none;font-weight:600}
#modal,.ov{backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.sheet{border-radius:24px;box-shadow:0 24px 60px rgba(15,23,42,.35);padding:22px}
.ov h2{font-size:22px;font-weight:800;letter-spacing:-.03em}
#who{display:table;margin:8px auto 0;padding:5px 12px;border-radius:99px;background:var(--card);box-shadow:0 1px 4px rgba(30,41,90,.10);font-weight:600}
#ver{opacity:.6}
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
  const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify(Object.assign({ tok: sess && sess.tok }, b)) });
  const j = await r.json();
  if (j.err === 'auth') { sess = null; try { localStorage.removeItem(SK); } catch (e) {} showLogin('Sesi habis, silakan masuk lagi'); throw new Error('auth'); }
  return j;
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
        sess = { tok: j.tok, name: j.name, role: j.role };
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
function claim() { scans.forEach(x => { if (!x.u && x.c !== UNKNOWN) { x.u = sess.name; x.p = 1; } }); }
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
      const items = scans.filter(x => x.p).slice(0, 100);
      if (!items.length) break;
      const j = await call({ a: 'add', items: items.map(x => ({ id: x.id, r: x.r, c: x.c, d: x.d, t: x.t, s: x.s })) });
      if (!j.ok || !j.res) break;
      let progressed = false;
      items.forEach(x => {
        const s = j.res[x.id]; if (!s) return; progressed = true;
        if (s.s === 'dup') { scans = scans.filter(y => y.id !== x.id); dupMsg(x, s); }
        else delete x.p;
      });
      reindex(); save(); render();
      if (!progressed) break;
    }
  } catch (e) {} finally { busy = false; }
}
async function pull(day) {
  if (!sess) return false;
  try {
    const j = await call({ a: 'list', d: day });
    if (!j.ok) return false;
    const pend = new Set(scans.filter(x => x.p).map(x => x.id));
    scans = scans.filter(x => x.p || (day !== 'all' && x.d !== day)).concat(j.rows.filter(r => !pend.has(r.id)));
    reindex(); save(); render(); return true;
  } catch (e) { return false; }
}

// ---------- hook ke fungsi aplikasi ----------
const _add = addResi;
addResi = function (code) {
  if (!sess) return;
  const rk = dateKey(new Date()) + '|' + code, rm = remote.get(rk);
  if (rm && !idx.has(rk)) { dupMsg({ r: code }, { by: rm.by, t: rm.t }); return; }   // sudah ada di server → langsung bunyi
  const n = scans.length; _add(code);
  if (scans.length > n) { const x = scans[scans.length - 1]; x.u = sess.name; x.p = 1; save(); flush(); }
};
const _render = render;
render = function () { _render(); renderPet(); who(); };
const _rl = renderList;
renderList = function (day) {
  _rl(day);
  if (!admin()) return;
  document.querySelectorAll('#list li').forEach(li => {
    const b = li.querySelector('[data-del]'); if (!b) return;
    const x = scans.find(s => s.id === b.dataset.del), sm = li.querySelector('.r small');
    if (x && x.u && sm) sm.textContent += ' · ' + x.u;
  });
};
const _ex = exportXls;
exportXls = async function (all) {
  await flush(); await pull(all ? 'all' : viewDay);
  const u = new Map(scans.map(x => [x.d + '|' + x.r, x.u || '']));
  const ok = typeof XLSX !== 'undefined', oa = ok && XLSX.utils.aoa_to_sheet;
  if (ok) XLSX.utils.aoa_to_sheet = function (a) {      // tambah kolom Petugas di sheet Detail
    if (a && a[0] && a[0][0] === 'No' && a[0][5] === 'No Resi') a = a.map((r, i) => r.concat(i ? (u.get(r[1] + '|' + r[5]) || '') : 'Petugas'));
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

// ---------- UI tambahan ----------
const w = document.createElement('div'); w.id = 'who'; $('ver').before(w);
function who() {
  if (!sess) { w.textContent = ''; return; }
  const p = pendN();
  w.textContent = '👤 ' + sess.name + ' (' + (admin() ? 'admin' : 'user') + ') · ' + (p ? '⏳ ' + p + ' belum terkirim' : '✓ tersinkron');
}
function mk(id, txt, fn) {
  const b = document.createElement('button'); b.id = id; b.type = 'button'; b.textContent = txt;
  b.onclick = () => { $('menu').hidden = true; fn(); }; $('menu').appendChild(b); return b;
}
mk('mUsers', '👥 Kelola pengguna', openUsers);
mk('mPass', '🔑 Ganti password saya', async () => {
  const p = prompt('Password baru (min 4 karakter):'); if (!p) return;
  try { const j = await call({ a: 'upass', p }); alert(j.ok ? 'Password diganti' : (j.err || 'Gagal')); } catch (e) { alert('Gagal terhubung'); }
});
mk('mOut', '🚪 Keluar', doLogout);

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
  const g = {};
  scans.filter(x => x.d === viewDay).forEach(x => { const k = x.u || '-'; (g[k] = g[k] || { Siang: 0, Sore: 0 })[x.s]++; });
  const ks = Object.keys(g).sort();
  $('petBody').innerHTML = ks.length ? ks.map(k => '<tr><td>' + esc(k) + '</td><td>' + g[k].Siang + '</td><td>' + g[k].Sore + '</td><td><b>' + (g[k].Siang + g[k].Sore) + '</b></td></tr>').join('')
    : '<tr><td colspan="4" class="empty">Belum ada scan</td></tr>';
}
function ui() {
  $('mUsers').hidden = !admin(); $('mReset').hidden = !admin(); tb.hidden = !admin();
  who();
}

async function openUsers() {
  const o = overlay('<h2>Kelola Pengguna</h2><div id="ul">Memuat…</div>' +
    '<input id="nN" placeholder="Nama baru" autocapitalize="none"><input id="nP" placeholder="Password (min 4)">' +
    '<select id="nR"><option value="user">user (pekerja)</option><option value="admin">admin</option></select>' +
    '<div class="err"></div><button id="nAdd" class="pri" type="button">Tambah pengguna</button><button id="nX" type="button">Tutup</button>');
  const err = o.querySelector('.err'), ul = o.querySelector('#ul');
  async function load() {
    try {
      const j = await call({ a: 'ulist' });
      ul.innerHTML = j.users.map(u => '<div class="urow"><span><b>' + esc(u.nama) + '</b> · ' + esc(u.peran) + '</span>' +
        '<button data-pw="' + esc(u.nama) + '">Reset PW</button><button class="danger" data-rm="' + esc(u.nama) + '">Hapus</button></div>').join('');
    } catch (e) { ul.textContent = 'Gagal memuat'; }
  }
  o.addEventListener('click', async e => {
    const t = e.target; err.textContent = '';
    try {
      if (t.id === 'nX') { o.remove(); return; }
      if (t.id === 'nAdd') {
        const j = await call({ a: 'uadd', n: o.querySelector('#nN').value, p: o.querySelector('#nP').value, r: o.querySelector('#nR').value });
        if (!j.ok) err.textContent = j.err; else { o.querySelector('#nN').value = ''; o.querySelector('#nP').value = ''; load(); }
      } else if (t.dataset.rm) {
        if (confirm('Hapus pengguna ' + t.dataset.rm + '? (data scan-nya tetap ada)')) { const j = await call({ a: 'udel', n: t.dataset.rm }); if (!j.ok) err.textContent = j.err; load(); }
      } else if (t.dataset.pw) {
        const p = prompt('Password baru untuk ' + t.dataset.pw + ' (min 4 karakter):');
        if (p) { const j = await call({ a: 'upass', n: t.dataset.pw, p }); err.textContent = j.ok ? '' : j.err; if (j.ok) alert('Password diganti'); }
      }
    } catch (x) { err.textContent = 'Gagal terhubung ke server'; }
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
  setTimeout(() => { if (!scans.some(x => x.id === id)) call({ a: 'del', id }).catch(() => {}); }, 50);
});
$('viewDate').addEventListener('change', () => pull(viewDay));

setInterval(flush, 10000);
setInterval(() => { if (admin() && document.visibilityState === 'visible') pull(viewDay); }, 30000);   // admin: pantau live
window.addEventListener('online', flush);

if (sess) { claim(); save(); ui(); render(); flush().then(() => pull(viewDay)); pullKeys(); }
else { ui(); showLogin(); }
})();
