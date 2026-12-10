window.VX = window.VX || {};

VX.inventory = (function() {
  let tab = 'items', filterQ = '', filterMode = 'ALL';

  function render(container) {
    const f = VX.db.firm(), today = VX.utils.todayISO();
    const lowCount = f.items.filter(i => VX.utils.num(i.stock) <= VX.utils.num(i.minStock)).length;
    const expCount = f.items.filter(i => i.expiry && VX.utils.daysBetween(today, i.expiry) <= 60).length;
    const totVal = f.items.reduce((s, i) => s + VX.utils.num(i.stock) * VX.utils.num(i.purchasePrice), 0);
    let bodyHTML = '';
    if (tab === 'items') {
      const list = f.items.filter(it => {
        if (filterMode === 'LOW' && VX.utils.num(it.stock) > VX.utils.num(it.minStock)) return false;
        if (filterMode === 'EXP' && (!it.expiry || VX.utils.daysBetween(today, it.expiry) > 60)) return false;
        if (filterQ) { const q = filterQ.toLowerCase(); return (it.name || '').toLowerCase().includes(q) || (it.code || '').toLowerCase().includes(q) || (it.hsn || '').toLowerCase().includes(q) || (it.batchNo || '').toLowerCase().includes(q); }
        return true;
      });
      bodyHTML = '<div class="card"><div class="card-header"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><input class="input input-sm" style="width:230px;" placeholder="आइटम, कोड, HSN, बैच खोजें..." value="' + VX.utils.esc(filterQ) + '" oninput="VX.inventory.setFilter(\'q\',this.value)"><select class="input input-sm" style="width:170px;" onchange="VX.inventory.setFilter(\'mode\',this.value)"><option value="ALL" ' + (filterMode === 'ALL' ? 'selected' : '') + '>सभी आइटम (' + f.items.length + ')</option><option value="LOW" ' + (filterMode === 'LOW' ? 'selected' : '') + '>लो-स्टॉक अलर्ट (' + lowCount + ')</option><option value="EXP" ' + (filterMode === 'EXP' ? 'selected' : '') + '>एक्सपायरी अलर्ट (' + expCount + ')</option></select></div><div style="display:flex;gap:8px;"><button class="btn btn-secondary btn-sm" onclick="VX.inventory.exportItems()">📥 Excel/CSV</button><button class="btn btn-primary btn-sm" onclick="VX.inventory.openItemModal()">+ नया आइटम जोड़ें</button></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>आइटम / कोड / गोदाम</th><th>HSN / GST</th><th>बैच व एक्सपायरी</th><th class="text-right">खरीद / होलसेल / सेल</th><th class="text-right">स्टॉक</th><th>एक्शन</th></tr></thead><tbody>' +
        (list.length ? list.map(it => {
          const isLow = VX.utils.num(it.stock) <= VX.utils.num(it.minStock);
          const expDays = it.expiry ? VX.utils.daysBetween(today, it.expiry) : 999;
          const expBadge = it.expiry ? (expDays < 0 ? '<span class="badge badge-danger">Expired</span>' : (expDays <= 60 ? '<span class="badge badge-warning">' + expDays + ' दिन शेष</span>' : '<span class="text-muted">' + VX.utils.fmtDate(it.expiry) + '</span>')) : '-';
          return '<tr><td><strong>' + VX.utils.esc(it.name) + '</strong><div class="text-muted" style="font-size:0.75rem;">कोड: ' + VX.utils.esc(it.code || '-') + ' | गोदाम: ' + VX.utils.esc(it.godown || 'Main') + (it.convRate > 1 ? ' | 1 ' + VX.utils.esc(it.unit) + ' = ' + it.convRate + ' ' + VX.utils.esc(it.secUnit) : '') + '</div></td><td>' + VX.utils.esc(it.hsn || '-') + '<div class="text-muted" style="font-size:0.75rem;">GST ' + (it.taxRate || 0) + '%</div></td><td>' + VX.utils.esc(it.batchNo || '-') + '<div style="margin-top:2px;">' + expBadge + '</div></td><td class="text-right" style="font-size:0.82rem;">ख: ' + VX.utils.fmtINR(it.purchasePrice) + '<br>हो: <strong>' + VX.utils.fmtINR(it.wholesalePrice || it.salePrice) + '</strong> | से: ' + VX.utils.fmtINR(it.salePrice) + '</td><td class="text-right"><span class="badge ' + (isLow ? 'badge-danger' : 'badge-success') + '">' + it.stock + ' ' + VX.utils.esc(it.unit) + '</span></td><td style="white-space:nowrap;"><button class="btn btn-xs btn-secondary" onclick="VX.inventory.openAdjustModal(\'' + it.id + '\')">±स्टॉक</button> <button class="btn btn-xs btn-secondary" onclick="VX.inventory.printBarcodes(\'' + it.id + '\', 12)">🏷️</button> <button class="btn btn-xs btn-primary" onclick="VX.inventory.openItemModal(\'' + it.id + '\')">✏️</button> <button class="btn btn-xs btn-danger" onclick="VX.inventory.deleteItem(\'' + it.id + '\')">🗑️</button></td></tr>';
        }).join('') : '<tr><td colspan="6" class="text-center text-muted" style="padding:28px;">कोई आइटम नहीं मिला।</td></tr>') + '</tbody></table></div></div>';
    } else if (tab === 'barcode') {
      const opts = f.items.map(it => '<option value="' + it.id + '">' + VX.utils.esc(it.name) + ' (' + VX.utils.esc(it.code || it.id) + ')</option>').join('');
      const sampleIt = f.items[0];
      bodyHTML = '<div class="card"><h3 class="card-title" style="margin-bottom:14px;">🏷️ बारकोड स्टिकर जेनरेटर व प्रिंट (Marg / Retail POS स्टाइल)</h3><div class="grid grid-3"><div class="form-group"><label class="form-label">आइटम चुनें</label><select id="bc-item" class="input" onchange="VX.inventory.updateBarcodePreview()">' + opts + '</select></div><div class="form-group"><label class="form-label">स्टिकर संख्या (Qty)</label><input id="bc-qty" type="number" min="1" max="60" value="12" class="input"></div><div class="form-group" style="justify-content:flex-end;"><button class="btn btn-primary" onclick="VX.inventory.triggerBarcodePrint()">🖨️ बारकोड शीट प्रिंट करें</button></div></div><div id="bc-preview" style="margin-top:14px;padding:18px;border:1px dashed var(--border);border-radius:12px;text-align:center;background:#fff;color:#000;">' + (sampleIt ? '<div style="font-weight:700;font-size:13px;">' + VX.utils.esc(sampleIt.name) + '</div><div>MRP: ' + VX.utils.fmtINR(sampleIt.mrp) + ' | Rate: ' + VX.utils.fmtINR(sampleIt.salePrice) + '</div>' + VX.utils.barcodeSVG(sampleIt.code || sampleIt.id, 46) : 'कोई आइटम नहीं') + '</div></div>';
    } else if (tab === 'godown') {
      const gMap = {};
      (f.godowns || ['Main Godown']).forEach(g => gMap[g] = { count: 0, qty: 0, value: 0 });
      f.items.forEach(it => { const g = it.godown || 'Main Godown'; if (!gMap[g]) gMap[g] = { count: 0, qty: 0, value: 0 }; gMap[g].count++; gMap[g].qty += VX.utils.num(it.stock); gMap[g].value += VX.utils.num(it.stock) * VX.utils.num(it.purchasePrice); });
      bodyHTML = '<div class="card"><div class="card-header"><h3 class="card-title">🏭 गोदाम / लोकेशन अनुसार स्टॉक</h3><button class="btn btn-primary btn-sm" onclick="VX.inventory.addGodown()">+ नया गोदाम जोड़ें</button></div><div class="grid grid-3">' + Object.entries(gMap).map(([name, st]) => '<div class="kpi-card kpi-accent-teal"><div class="kpi-label">' + VX.utils.esc(name) + '</div><div class="kpi-value">' + VX.utils.fmtINR(st.value) + '</div><div class="kpi-sub">आइटम: ' + st.count + ' | कुल यूनिट्स: ' + st.qty.toFixed(1) + '</div></div>').join('') + '</div></div>';
    }
    container.innerHTML = '<div class="grid grid-4" style="margin-bottom:16px;"><div class="kpi-card kpi-accent-teal"><div class="kpi-label">कुल आइटम</div><div class="kpi-value">' + f.items.length + '</div></div><div class="kpi-card kpi-accent-blue"><div class="kpi-label">स्टॉक वैल्यू (खरीद पर)</div><div class="kpi-value">' + VX.utils.fmtINR(totVal) + '</div></div><div class="kpi-card kpi-accent-red"><div class="kpi-label">लो-स्टॉक अलर्ट</div><div class="kpi-value">' + lowCount + '</div></div><div class="kpi-card kpi-accent-amber"><div class="kpi-label">नज़दीकी एक्सपायरी (60 दिन)</div><div class="kpi-value">' + expCount + '</div></div></div><div class="tabs"><button class="tab-btn ' + (tab === 'items' ? 'active' : '') + '" onclick="VX.inventory.setTab(\'items\')">📦 आइटम व बैच मास्टर</button><button class="tab-btn ' + (tab === 'godown' ? 'active' : '') + '" onclick="VX.inventory.setTab(\'godown\')">🏭 गोदाम स्टॉक</button><button class="tab-btn ' + (tab === 'barcode' ? 'active' : '') + '" onclick="VX.inventory.setTab(\'barcode\')">🏷️ बारकोड स्टिकर प्रिंट</button></div>' + bodyHTML;
  }
  function setTab(t) { tab = t; render(document.getElementById('page-content')); }
  function setFilter(k, v) { if (k === 'q') filterQ = v; else filterMode = v; render(document.getElementById('page-content')); }
  function openItemModal(itemId) {
    const f = VX.db.firm();
    const it = itemId ? f.items.find(x => x.id === itemId) : { name: '', code: 'ITM' + (f.items.length + 101), hsn: '', category: 'General', unit: 'Box', secUnit: 'Pcs', convRate: 1, mrp: 0, salePrice: 0, wholesalePrice: 0, purchasePrice: 0, taxRate: 18, stock: 0, minStock: 5, batchNo: '', expiry: '', godown: (f.godowns && f.godowns[0]) || 'Main Godown' };
    const gOpts = (f.godowns || ['Main Godown']).map(g => '<option value="' + VX.utils.esc(g) + '" ' + (it.godown === g ? 'selected' : '') + '>' + VX.utils.esc(g) + '</option>').join('');
    VX.utils.openModal(itemId ? 'आइटम एडिट करें' : 'नया आइटम जोड़ें (Marg + Vyapar फीचर्स)',
      '<div class="grid grid-3"><div class="form-group" style="grid-column:span 2;"><label class="form-label">आइटम का नाम *</label><input id="im-name" class="input" value="' + VX.utils.esc(it.name) + '"></div><div class="form-group"><label class="form-label">कोड / बारकोड</label><input id="im-code" class="input" value="' + VX.utils.esc(it.code) + '"></div><div class="form-group"><label class="form-label">HSN कोड</label><input id="im-hsn" class="input" value="' + VX.utils.esc(it.hsn) + '"></div><div class="form-group"><label class="form-label">कैटेगरी</label><input id="im-cat" class="input" value="' + VX.utils.esc(it.category) + '"></div><div class="form-group"><label class="form-label">GST रेट (%)</label><select id="im-tax" class="input">' + [0,5,12,18,28].map(r => '<option value="' + r + '" ' + (Number(it.taxRate) === r ? 'selected' : '') + '>' + r + '%</option>').join('') + '</select></div><div class="form-group"><label class="form-label">मुख्य यूनिट (जैसे Box)</label><input id="im-unit" class="input" value="' + VX.utils.esc(it.unit) + '"></div><div class="form-group"><label class="form-label">छोटी यूनिट (जैसे Pcs)</label><input id="im-sec" class="input" value="' + VX.utils.esc(it.secUnit) + '"></div><div class="form-group"><label class="form-label">1 मुख्य = कितने छोटे?</label><input id="im-conv" type="number" class="input" value="' + (it.convRate || 1) + '"></div><div class="form-group"><label class="form-label">खरीद रेट (Purchase ₹)</label><input id="im-pur" type="number" step="any" class="input" value="' + it.purchasePrice + '"></div><div class="form-group"><label class="form-label">होलसेल रेट (Wholesale ₹)</label><input id="im-whl" type="number" step="any" class="input" value="' + (it.wholesalePrice || 0) + '"></div><div class="form-group"><label class="form-label">सेल / रिटेल रेट (₹)</label><input id="im-sale" type="number" step="any" class="input" value="' + it.salePrice + '"></div><div class="form-group"><label class="form-label">MRP (₹)</label><input id="im-mrp" type="number" step="any" class="input" value="' + (it.mrp || 0) + '"></div><div class="form-group"><label class="form-label">मौजूदा स्टॉक</label><input id="im-stk" type="number" step="any" class="input" value="' + it.stock + '"></div><div class="form-group"><label class="form-label">मिनिमम अलर्ट स्टॉक</label><input id="im-min" type="number" step="any" class="input" value="' + (it.minStock || 5) + '"></div><div class="form-group"><label class="form-label">बैच नंबर (Batch)</label><input id="im-batch" class="input" value="' + VX.utils.esc(it.batchNo || '') + '"></div><div class="form-group"><label class="form-label">एक्सपायरी डेट (Expiry)</label><input id="im-exp" type="date" class="input" value="' + VX.utils.esc(it.expiry || '') + '"></div><div class="form-group"><label class="form-label">गोदाम</label><select id="im-godown" class="input">' + gOpts + '</select></div></div>',
      '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द करें</button><button class="btn btn-primary" onclick="VX.inventory.saveItem(\'' + (itemId || '') + '\')">💾 सेव करें</button>', true);
  }
  function saveItem(itemId) {
    const name = document.getElementById('im-name').value.trim(); if (!name) { VX.utils.toast('आइटम का नाम आवश्यक है!', 'error'); return; }
    const f = VX.db.firm();
    const obj = { id: itemId || VX.utils.uid('it'), name, code: document.getElementById('im-code').value.trim(), hsn: document.getElementById('im-hsn').value.trim(), category: document.getElementById('im-cat').value.trim() || 'General', taxRate: VX.utils.num(document.getElementById('im-tax').value), unit: document.getElementById('im-unit').value.trim() || 'Pcs', secUnit: document.getElementById('im-sec').value.trim() || 'Pcs', convRate: Math.max(1, VX.utils.num(document.getElementById('im-conv').value)), purchasePrice: VX.utils.num(document.getElementById('im-pur').value), wholesalePrice: VX.utils.num(document.getElementById('im-whl').value), salePrice: VX.utils.num(document.getElementById('im-sale').value), mrp: VX.utils.num(document.getElementById('im-mrp').value), stock: VX.utils.num(document.getElementById('im-stk').value), minStock: VX.utils.num(document.getElementById('im-min').value), batchNo: document.getElementById('im-batch').value.trim(), expiry: document.getElementById('im-exp').value, godown: document.getElementById('im-godown').value };
    if (itemId) { const idx = f.items.findIndex(x => x.id === itemId); if (idx >= 0) f.items[idx] = obj; VX.db.logAudit('Inventory', 'Edit', 'आइटम अपडेट: ' + name); }
    else { f.items.push(obj); VX.db.logAudit('Inventory', 'Create', 'नया आइटम जुड़ा: ' + name); }
    VX.db.save(); VX.utils.closeModal(); VX.utils.toast('आइटम सफलतापूर्वक सेव हुआ!', 'success'); render(document.getElementById('page-content'));
  }
  function openAdjustModal(itemId) {
    const it = VX.db.firm().items.find(x => x.id === itemId); if (!it) return;
    VX.utils.openModal('स्टॉक समायोजन — ' + it.name, '<div class="form-group"><label class="form-label">प्रकार</label><select id="adj-type" class="input"><option value="add">+ स्टॉक जोड़ें (Add)</option><option value="sub">- स्टॉक घटाएँ (Damage / Loss)</option></select></div><div class="form-group"><label class="form-label">मात्रा (' + VX.utils.esc(it.unit) + ')</label><input id="adj-qty" type="number" step="any" class="input" value="1"></div><div class="form-group"><label class="form-label">कारण / नोट</label><input id="adj-note" class="input" placeholder="जैसे: टूटा हुआ माल / फिजिकल मिलान"></div>', '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.inventory.applyAdjust(\'' + itemId + '\')">अपडेट करें</button>');
  }
  function applyAdjust(itemId) {
    const it = VX.db.firm().items.find(x => x.id === itemId); if (!it) return;
    const type = document.getElementById('adj-type').value, qty = VX.utils.num(document.getElementById('adj-qty').value), note = document.getElementById('adj-note').value.trim();
    it.stock = Math.round((VX.utils.num(it.stock) + (type === 'add' ? qty : -qty)) * 100) / 100;
    VX.db.logAudit('Inventory', 'Adjust', it.name + ': ' + (type === 'add' ? '+' : '-') + qty + ' ' + it.unit + ' (' + note + ')');
    VX.db.save(); VX.utils.closeModal(); VX.utils.toast('स्टॉक अपडेट हो गया!', 'success'); render(document.getElementById('page-content'));
  }
  function deleteItem(id) {
    if (!confirm('क्या आप इस आइटम को हटाना चाहते हैं?')) return;
    const f = VX.db.firm(), idx = f.items.findIndex(x => x.id === id);
    if (idx >= 0) { VX.db.logAudit('Inventory', 'Delete', 'आइटम हटाया: ' + f.items[idx].name); f.items.splice(idx, 1); VX.db.save(); render(document.getElementById('page-content')); }
  }
  function addGodown() {
    const g = prompt('नए गोदाम / लोकेशन का नाम लिखें:'); if (!g || !g.trim()) return;
    const f = VX.db.firm(); f.godowns = f.godowns || ['Main Godown'];
    if (!f.godowns.includes(g.trim())) f.godowns.push(g.trim());
    VX.db.save(); render(document.getElementById('page-content'));
  }
  function updateBarcodePreview() {
    const it = VX.db.firm().items.find(x => x.id === document.getElementById('bc-item').value); if (!it) return;
    document.getElementById('bc-preview').innerHTML = '<div style="font-weight:700;font-size:13px;">' + VX.utils.esc(it.name) + '</div><div>MRP: ' + VX.utils.fmtINR(it.mrp) + ' | Rate: ' + VX.utils.fmtINR(it.salePrice) + '</div>' + VX.utils.barcodeSVG(it.code || it.id, 46);
  }
  function triggerBarcodePrint() { printBarcodes(document.getElementById('bc-item').value, Math.max(1, Math.min(60, parseInt(document.getElementById('bc-qty').value, 10) || 12))); }
  function printBarcodes(itemId, qty) {
    const it = VX.db.firm().items.find(x => x.id === itemId); if (!it) return;
    const f = VX.db.firm();
    const cell = '<div style="border:1px dashed #666;padding:6px;text-align:center;page-break-inside:avoid;"><div style="font-size:9px;font-weight:bold;">' + VX.utils.esc(f.name) + '</div><div style="font-size:10px;font-weight:bold;white-space:nowrap;overflow:hidden;">' + VX.utils.esc(it.name.slice(0, 28)) + '</div><div style="font-size:10px;">MRP: ' + VX.utils.fmtINR(it.mrp) + ' | <b>' + VX.utils.fmtINR(it.salePrice) + '</b></div>' + VX.utils.barcodeSVG(it.code || it.id, 36) + '</div>';
    let grid = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">'; for (let i = 0; i < qty; i++) grid += cell; grid += '</div>';
    VX.utils.printHTML(grid, 'print-a4');
  }
  function exportItems() {
    const f = VX.db.firm();
    VX.parser.exportCSV('VyaparX_Items_' + VX.utils.todayISO() + '.csv', ['Item Name','Item Code','HSN','Category','Base Unit','Secondary Unit','Conversion Rate','MRP','Sale Price','Wholesale Price','Purchase Price','Tax Rate','Opening Stock Qty','Min Stock','Batch No','Expiry Date','Godown'], f.items.map(i => [i.name, i.code, i.hsn, i.category, i.unit, i.secUnit, i.convRate, i.mrp, i.salePrice, i.wholesalePrice, i.purchasePrice, i.taxRate, i.stock, i.minStock, i.batchNo, i.expiry, i.godown]));
    VX.utils.toast('आइटम लिस्ट Excel/CSV में डाउनलोड हो गई!', 'success');
  }
  return { render, setTab, setFilter, openItemModal, saveItem, openAdjustModal, applyAdjust, deleteItem, addGodown, updateBarcodePreview, triggerBarcodePrint, printBarcodes, exportItems };
})();
