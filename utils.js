window.VX = window.VX || {};

VX.utils = (function() {
  const GST_STATES = [
    '01-Jammu & Kashmir','02-Himachal Pradesh','03-Punjab','04-Chandigarh','05-Uttarakhand',
    '06-Haryana','07-Delhi','08-Rajasthan','09-Uttar Pradesh','10-Bihar','11-Sikkim',
    '12-Arunachal Pradesh','13-Nagaland','14-Manipur','15-Mizoram','16-Tripura','17-Meghalaya',
    '18-Assam','19-West Bengal','20-Jharkhand','21-Odisha','22-Chhattisgarh','23-Madhya Pradesh',
    '24-Gujarat','26-Dadra & Nagar Haveli','27-Maharashtra','29-Karnataka','30-Goa',
    '32-Kerala','33-Tamil Nadu','34-Puducherry','36-Telangana','37-Andhra Pradesh','38-Ladakh'
  ];

  function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function monthISO() { return todayISO().slice(0, 7); }
  function esc(str) {
    if (str == null) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(/[₹,\s]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function fmtINR(amount, showSign) {
    const n = num(amount);
    const formatted = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sign = n < 0 ? '-' : (showSign && n > 0 ? '+' : '');
    return sign + '₹' + formatted;
  }
  function fmtDate(iso) {
    if (!iso) return '-';
    const p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? (p[2] + '/' + p[1] + '/' + p[0]) : iso;
  }
  function daysBetween(iso1, iso2) {
    return Math.floor((new Date(iso2 || todayISO()) - new Date(iso1 || todayISO())) / 86400000);
  }
  function amountInWords(amount) {
    const a = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
    const b = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
    const n = Math.round(Math.abs(num(amount)));
    if (n === 0) return 'Rupees Zero Only';
    const two = (x) => x < 20 ? a[x] : (b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''));
    const three = (x) => x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x);
    let str = '';
    const cr = Math.floor(n / 10000000), lk = Math.floor((n % 10000000) / 100000), th = Math.floor((n % 100000) / 1000), rem = n % 1000;
    if (cr) str += three(cr) + ' Crore ';
    if (lk) str += two(lk) + ' Lakh ';
    if (th) str += two(th) + ' Thousand ';
    if (rem) str += three(rem);
    return 'Rupees ' + str.trim() + ' Only';
  }
  function toast(msg, type) {
    let wrap = document.getElementById('toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toast-wrap'; wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 250); }, 3200);
  }
  function openModal(title, bodyHTML, footerHTML, large) {
    const bd = document.getElementById('vx-modal');
    const box = document.getElementById('vx-modal-box');
    document.getElementById('vx-modal-title').textContent = title;
    document.getElementById('vx-modal-body').innerHTML = bodyHTML;
    document.getElementById('vx-modal-footer').innerHTML = footerHTML || '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">बंद करें</button>';
    box.className = 'modal-box' + (large ? ' modal-lg' : '');
    bd.classList.add('open');
  }
  function closeModal() { const bd = document.getElementById('vx-modal'); if (bd) bd.classList.remove('open'); }

  const C39 = {
    '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn',
    '6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw',
    'C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn',
    'I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww',
    'O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
    'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn',
    '-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn'
  };
  function barcodeSVG(code, height) {
    const clean = '*' + String(code || 'ITEM01').toUpperCase().replace(/[^0-9A-Z\-\. ]/g, '') + '*';
    const h = height || 42;
    let x = 4, rects = '';
    for (let i = 0; i < clean.length; i++) {
      const pat = C39[clean[i]] || C39['0'];
      for (let j = 0; j < pat.length; j++) {
        const w = pat[j] === 'w' ? 3 : 1.2;
        if (j % 2 === 0) rects += '<rect x="' + x.toFixed(1) + '" y="2" width="' + w + '" height="' + h + '" fill="#000"/>';
        x += w;
      }
      x += 1.5;
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(x + 4) + '" height="' + (h + 16) + '" viewBox="0 0 ' + Math.ceil(x + 4) + ' ' + (h + 16) + '">' +
      rects + '<text x="' + (x / 2).toFixed(1) + '" y="' + (h + 13) + '" text-anchor="middle" font-family="monospace" font-size="10" fill="#000">' + esc(code) + '</text></svg>';
  }

  function qrCodeSVG(text, size) {
    size = size || 120;
    try {
      const matrix = generateQRMatrix(text || 'upi://pay');
      const n = matrix.length;
      const cell = size / (n + 8);
      let d = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (matrix[r][c]) {
            const x = ((c + 4) * cell).toFixed(2), y = ((r + 4) * cell).toFixed(2);
            d += 'M' + x + ' ' + y + 'h' + cell.toFixed(2) + 'v' + cell.toFixed(2) + 'h-' + cell.toFixed(2) + 'z';
          }
        }
      }
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    } catch (e) {
      return '<div style="border:1px solid #333;padding:8px;font-size:10px;text-align:center;">UPI: ' + esc(text) + '</div>';
    }
  }

  function generateQRMatrix(str) {
    const utf8 = new TextEncoder().encode(str);
    const specs = [
      { v: 1, cap: 17, total: 26, ec: 7, align: [] },
      { v: 2, cap: 32, total: 44, ec: 10, align: [6, 18] },
      { v: 3, cap: 53, total: 70, ec: 15, align: [6, 22] },
      { v: 4, cap: 78, total: 100, ec: 20, align: [6, 26] },
      { v: 5, cap: 106, total: 134, ec: 26, align: [6, 30] },
      { v: 6, cap: 134, total: 172, ec: 18, blocks: 2, align: [6, 34] }
    ];
    let spec = specs.find(s => utf8.length <= s.cap) || specs[5];
    const dataBytes = utf8.slice(0, spec.cap);
    const blocks = spec.blocks || 1;
    const dataCodewords = spec.total - spec.ec * blocks;
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(4, 4); pushBits(dataBytes.length, 8);
    for (let b of dataBytes) pushBits(b, 8);
    pushBits(0, Math.min(4, dataCodewords * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0; for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }
    let padToggle = true;
    while (codewords.length < dataCodewords) { codewords.push(padToggle ? 0xEC : 0x11); padToggle = !padToggle; }
    const gfExp = new Uint8Array(512), gfLog = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) { gfExp[i] = x; gfLog[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : gfExp[gfLog[a] + gfLog[b]];
    function rsGen(deg) {
      let poly = [1];
      for (let i = 0; i < deg; i++) {
        const next = new Array(poly.length + 1).fill(0);
        for (let j = 0; j < poly.length; j++) { next[j] ^= poly[j]; next[j + 1] ^= gfMul(poly[j], gfExp[i]); }
        poly = next;
      }
      return poly;
    }
    function rsEncode(data, ecCount) {
      const gen = rsGen(ecCount), rem = new Array(ecCount).fill(0);
      for (let d of data) {
        const factor = d ^ rem.shift(); rem.push(0);
        for (let i = 0; i < ecCount; i++) rem[i] ^= gfMul(gen[i + 1], factor);
      }
      return rem;
    }
    const blkSize = dataCodewords / blocks, dataBlocks = [], ecBlocks = [];
    for (let b = 0; b < blocks; b++) {
      const db = codewords.slice(b * blkSize, (b + 1) * blkSize);
      dataBlocks.push(db); ecBlocks.push(rsEncode(db, spec.ec));
    }
    const finalBytes = [];
    for (let i = 0; i < blkSize; i++) for (let b = 0; b < blocks; b++) finalBytes.push(dataBlocks[b][i]);
    for (let i = 0; i < spec.ec; i++) for (let b = 0; b < blocks; b++) finalBytes.push(ecBlocks[b][i]);

    const N = 17 + spec.v * 4;
    const mat = Array.from({ length: N }, () => new Array(N).fill(null));
    const isFunc = Array.from({ length: N }, () => new Array(N).fill(false));
    const setM = (r, c, val) => { if (r >= 0 && r < N && c >= 0 && c < N) { mat[r][c] = val; isFunc[r][c] = true; } };
    function finder(tr, tc) {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        setM(tr + r, tc + c, (inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))) ? 1 : 0);
      }
    }
    finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
    for (let i = 8; i < N - 8; i++) { setM(6, i, i % 2 === 0 ? 1 : 0); setM(i, 6, i % 2 === 0 ? 1 : 0); }
    if (spec.align.length) {
      for (let r of spec.align) for (let c of spec.align) {
        if (isFunc[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setM(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0);
      }
    }
    setM(N - 8, 8, 1);
    for (let i = 0; i <= 8; i++) { if (!isFunc[8][i]) setM(8, i, 0); if (!isFunc[i][8]) setM(i, 8, 0); }
    for (let i = N - 8; i < N; i++) { setM(8, i, 0); setM(i, 8, 0); }
    const allBits = [];
    for (let b of finalBytes) for (let i = 7; i >= 0; i--) allBits.push((b >> i) & 1);
    let bi = 0, up = true;
    for (let col = N - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < N; i++) {
        const r = up ? N - 1 - i : i;
        for (let k = 0; k < 2; k++) {
          const c = col - k;
          if (!isFunc[r][c]) {
            const bit = bi < allBits.length ? allBits[bi++] : 0;
            mat[r][c] = bit ^ (((r + c) % 2 === 0) ? 1 : 0);
          }
        }
      }
      up = !up;
    }
    const fmt = 0x77C4;
    for (let i = 0; i < 6; i++) mat[8][i] = (fmt >> (14 - i)) & 1;
    mat[8][7] = (fmt >> 8) & 1; mat[8][8] = (fmt >> 7) & 1; mat[7][8] = (fmt >> 6) & 1;
    for (let i = 0; i < 6; i++) mat[5 - i][8] = (fmt >> (5 - i)) & 1;
    for (let i = 0; i < 8; i++) mat[8][N - 1 - i] = (fmt >> i) & 1;
    for (let i = 0; i < 7; i++) mat[N - 7 + i][8] = (fmt >> (14 - i)) & 1;
    return mat;
  }

  function barChartSVG(items, height) {
    height = height || 190;
    if (!items || !items.length) return '<div class="text-muted" style="padding:30px;text-align:center;">कोई डेटा उपलब्ध नहीं</div>';
    const maxVal = Math.max(1, ...items.map(i => Math.max(i.value || 0, i.value2 || 0)));
    const w = 520, padL = 12, padR = 12, padT = 18, padB = 30, chartH = height - padT - padB;
    const slotW = (w - padL - padR) / items.length, barW = Math.min(28, slotW * 0.42);
    let svg = '<svg viewBox="0 0 ' + w + ' ' + height + '" style="width:100%;height:' + height + 'px;display:block;">';
    for (let g = 0; g <= 3; g++) {
      const y = padT + (chartH * g / 3);
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="3,3"/>';
    }
    items.forEach((it, idx) => {
      const cx = padL + idx * slotW + slotW / 2;
      const h1 = Math.max(2, ((it.value || 0) / maxVal) * chartH), y1 = padT + chartH - h1;
      const x1 = it.value2 !== undefined ? cx - barW - 2 : cx - barW / 2;
      svg += '<rect x="' + x1.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h1.toFixed(1) + '" rx="5" fill="var(--primary)"><title>' + esc(it.label) + ': ' + fmtINR(it.value) + '</title></rect>';
      if (it.value2 !== undefined) {
        const h2 = Math.max(2, ((it.value2 || 0) / maxVal) * chartH), y2 = padT + chartH - h2;
        svg += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + y2.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h2.toFixed(1) + '" rx="5" fill="#f59e0b"><title>' + esc(it.label) + ' (खरीद/खर्च): ' + fmtINR(it.value2) + '</title></rect>';
      }
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="11" fill="currentColor" opacity="0.72">' + esc(it.label) + '</text>';
    });
    svg += '</svg>';
    return svg;
  }

  function printHTML(html, modeClass) {
    let root = document.getElementById('print-root');
    if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
    root.innerHTML = '<div class="' + (modeClass || 'print-a4') + '">' + html + '</div>';
    setTimeout(() => window.print(), 120);
  }
  function openWhatsApp(phone, message) {
    const clean = String(phone || '').replace(/\D/g, '');
    const withCode = clean.length === 10 ? '91' + clean : clean;
    window.open('https://wa.me/' + withCode + '?text=' + encodeURIComponent(message), '_blank');
  }

  return { GST_STATES, uid, todayISO, monthISO, esc, num, fmtINR, fmtDate, daysBetween, amountInWords, toast, openModal, closeModal, barcodeSVG, qrCodeSVG, barChartSVG, printHTML, openWhatsApp };
})();
