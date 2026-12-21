/* fix-spx.js — resi Shopee (SPX) harus utuh: SPXID + 11 angka + 1 huruf = 17 karakter (contoh SPXID06483984693C).
   Bacaan terpotong (mis. SPXID0648398) tidak lagi dihitung sebagai resi. Pasang SETELAH sync.js. */
(function () {
'use strict';
const SPX_RE = /^SPXID\d{11}[A-Z]$/;
RULES.forEach(r => { if (r[0] === 'SPX') r[1] = SPX_RE; });

// Scanner fisik / ketik manual: kalau SPX tidak utuh, beri peringatan jelas (kamera: bacaan terpotong diabaikan diam-diam sampai terbaca utuh)
const _hc = handleCode;
handleCode = function (raw) {
  const c = normalize(raw);
  if (/^SPX/.test(c) && detectCarrier(c) === UNKNOWN && !extractResi([{ text: raw, fmt: 'qr_code' }]).length) {
    beep('unk'); vibrate(120);
    banner('unk', 'RESI SPX TIDAK UTUH: ' + c, 'Harus 17 karakter, contoh SPXID06483984693C. Scan ulang');
    return;
  }
  _hc(raw);
};

// Tandai resi lama yang terpotong di Daftar Scan supaya mudah dicari dan dihapus (tombol ✕)
const _rl = renderList;
renderList = function (day) {
  _rl(day);
  document.querySelectorAll('#list li').forEach(li => {
    const b = li.querySelector('[data-del]'); if (!b) return;
    const x = scans.find(s => s.id === b.dataset.del);
    if (x && detectCarrier(String(x.r)) === UNKNOWN) {
      const sm = li.querySelector('.r small');
      if (sm) sm.innerHTML += ' · <span style="color:var(--bad);font-weight:700">⚠ TIDAK UTUH</span>';
      li.style.background = 'var(--badbg)';
    }
  });
};
render();
})();
