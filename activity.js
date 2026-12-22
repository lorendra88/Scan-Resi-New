/* activity.js — admin bisa lihat siapa saja yang membuka aplikasi. Pasang SETELAH sync.js. */
(function () {
'use strict';
if (window.__actOnce) return; window.__actOnce = true;
const API = 'https://script.google.com/macros/s/AKfycbyIH9HAuGJ0j_ZKeuUwTBY7meaHBoMSJySf3QbdW4t8FNscGjPhiMoiiZ_szi8nn0Sp/exec';
const sess = () => { try { return JSON.parse(localStorage.getItem('scan-resi-sess') || 'null'); } catch (e) { return null; } };
function dev() {
  const u = navigator.userAgent, os = /iPhone|iPad|iPod/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Lainnya';
  const app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  return os + (app ? ' (aplikasi)' : ' (browser)');
}
async function post(b) {
  const s = sess(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(API, { method: 'POST', signal: ctl.signal, body: JSON.stringify(Object.assign({ tok: s && s.tok }, b)) });
    return await r.json();
  } finally { clearTimeout(tm); }
}

// ---------- kirim "saya aktif" (maks. tiap 2 menit) ----------
let lastPing = 0;
async function ping(force) {
  const s = sess(); if (!s || document.visibilityState !== 'visible') return;
  const now = Date.now(); if (!force && now - lastPing < 120000) return;
  lastPing = now;
  let login = false; try { login = localStorage.getItem('scan-resi-pt') !== s.tok; } catch (e) {}
  try { const j = await post({ a: 'ping', dev: dev(), login }); if (j.ok && login) localStorage.setItem('scan-resi-pt', s.tok); } catch (e) {}
}
setInterval(() => { const s = sess(); let t = ''; try { t = localStorage.getItem('scan-resi-pt'); } catch (e) {} if (s && t !== s.tok) ping(true); }, 5000);   // login baru
setInterval(ping, 300000);
document.addEventListener('visibilitychange', () => ping());
window.addEventListener('focus', () => ping());
setTimeout(() => ping(true), 2500);

// ---------- layar aktivitas (admin) ----------
const rel = ms => { if (!ms) return 'belum pernah'; const d = new Date(ms), m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  const r = m < 1 ? 'baru saja' : m < 60 ? m + ' mnt lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : Math.floor(m / 1440) + ' hari lalu';
  return d.toTimeString().slice(0, 5) + ' · ' + d.getDate() + '/' + (d.getMonth() + 1) + ' (' + r + ')'; };
async function openAct() {
  const o = document.createElement('div'); o.className = 'ov';
  o.innerHTML = '<div class="sheet"><h2>Aktivitas Pengguna</h2><div id="acS" style="color:var(--muted);font-size:13px">Memuat…</div><div id="acL"></div>' +
    '<button id="acR" type="button">🔄 Muat ulang</button><button id="acX" type="button" class="pri">Tutup</button></div>';
  o.addEventListener('click', e => e.stopPropagation()); document.body.appendChild(o);
  o.querySelector('#acX').onclick = () => o.remove();
  const load = async () => {
    o.querySelector('#acS').textContent = 'Memuat…';
    try {
      const j = await post({ a: 'activity' });
      if (!j.ok) { o.querySelector('#acS').textContent = j.err || 'Gagal'; return; }
      const us = j.users.slice().sort((a, b) => b.aktif - a.aktif), mins = u => (j.now - u.aktif) / 60000;
      const on = us.filter(u => u.aktif && mins(u) < 10).length, hr = us.filter(u => u.aktif && mins(u) < 60).length;
      o.querySelector('#acS').textContent = '🟢 Aktif sekarang (< 10 mnt): ' + on + ' · 🟡 Dalam 1 jam: ' + hr + ' · Total akun: ' + us.length;
      o.querySelector('#acL').innerHTML = us.map(u => {
        const m = mins(u), dot = !u.aktif ? '⚫' : m < 10 ? '🟢' : m < 60 ? '🟡' : '⚪';
        return '<div class="urow" style="align-items:flex-start"><span>' + dot + ' <b>' + esc(u.nama) + '</b> · ' + (u.peran === 'spv' ? 'supervisor' : esc(u.peran)) + (u.gudang ? ' · ' + esc(u.gudang) : '') +
          '<br><small style="color:var(--muted)">Terakhir aktif: ' + rel(u.aktif) + '<br>Login terakhir: ' + rel(u.login) + (u.dev ? '<br>' + esc(u.dev) : '') + (u.cnt ? ' · ' + u.cnt + '× login' : '') + '</small></span></div>';
      }).join('');
    } catch (e) { o.querySelector('#acS').textContent = 'Gagal terhubung ke server'; }
  };
  o.querySelector('#acR').onclick = load; load();
}
const b = document.createElement('button'); b.id = 'mAct'; b.type = 'button'; b.textContent = '👁 Aktivitas pengguna'; b.hidden = true;
b.onclick = () => { document.getElementById('menu').hidden = true; openAct(); };
document.getElementById('menu').appendChild(b);
document.getElementById('btnMenu').addEventListener('click', () => { const s = sess(); b.hidden = !(s && s.role === 'admin'); });
})();
