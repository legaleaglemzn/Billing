window.VX = window.VX || {};

VX.billing = (function() {
  let draft = null, editingId = null, listFilter = { q: '', type: 'ALL' };

  function initDraft(type, existing) {
    const f = VX.db.firm();
    if (existing) { editingId = existing.id; draft = JSON.parse(JSON.stringify(existing)); return; }
    editingId = null;
    const t = type || 'Sale';
    draft = {
      id: VX.utils.uid('inv'), type: t, docNo: VX.db.nextDocNo(t), date: VX.utils.todayISO(), dueDate: VX.utils.todayISO(),
      partyId: '', partyName: '', partyPhone: '', partyGstin: '', partyState: f.state || '09-Uttar Pradesh', route: '',
      salesmanId: (f.staff && f.staff[0]) ? f.staff[0].id : '', isGst: t !== 'Estimate', priceTier: 'wholesale',
      items: [], billDiscount: 0, otherCharges: 0, paidCash: 0, paidUpi: 0, paidBank: 0, notes: '', customValues: {}
    };
    addBlankRow();
  }
  function addBlankRow() {
    draft.items.push({ itemId: '', name: '', hsn: '', batchNo: '', expiry: '', unit: 'Pcs', baseUnit: 'Pcs', secUnit: 'Pcs', convRate: 1, useSec: false, qty: 1, freeQty: 0, rate: 0, purchasePrice: 0, discPct: 0, taxRate: 18 });
  }
  function calcDraft() {
    const f = VX.db.firm();
    const interState = draft.isGst && draft.partyState && f.state && draft.partyState.slice(0, 2) !== f.state.slice(0, 2);
    let subTotal = 0, totalTax = 0;
    draft.items.forEach(row => {
      const base = VX.utils.num(row.qty) * VX.utils.num(row.rate);
      const afterDisc = base - (base * VX.utils.num(row.discPct) / 100);
      const taxAmt = afterDisc * (draft.isGst ? VX.utils.num(row.taxRate) : 0) / 100;
      row.taxable = Math.round(afterDisc * 100) / 100;
      row.taxAmt = Math.round(taxAmt * 100) / 100;
      row.total = Math.round((afterDisc + taxAmt) * 100) / 100;
      subTotal += row.taxable; totalTax += row.taxAmt;
    });
    const rawGrand = subTotal + totalTax - VX.utils.num(draft.billDiscount) + VX.utils.num(draft.otherCharges);
    const grandTotal = Math.round(rawGrand);
    const roundOff = Math.round((grandTotal - rawGrand) * 100) / 100;
    const paidTotal = Math.round((VX.utils.num(draft.paidCash) + VX.utils.num(draft.paidUpi) + VX.utils.num(draft.paidBank)) * 100) / 100;
    const balanceDue = Math.round((grandTotal - paidTotal) * 100) / 100;
    return {
      interState, subTotal: Math.round(subTotal * 100) / 100, totalTax: Math.round(totalTax * 100) / 100,
      cgst: interState ? 0 : Math.round((totalTax / 2) * 100) / 100, sgst: interState ? 0 : Math.round((totalTax / 2) * 100) / 100,
      igst: interState ? Math.round(totalTax * 100) / 100 : 0, roundOff, grandTotal, paidTotal, balanceDue
    };
  }
  function findLastRateForParty(partyId, itemId) {
    if (!partyId || !itemId) return null;
    const f = VX.db.firm();
    for (let i = f.invoices.length - 1; i >= 0; i--) {
      if (f.invoices[i].partyId === partyId && f.invoices[i].type === 'Sale') {
        const found = (f.invoices[i].items || []).find(x => x.itemId === itemId);
        if (found) return found.rate;
      }
    }
    return null;
  }

  function renderForm(container, forcedType) {
    if (!draft || (forcedType && !editingId && draft.type !== forcedType)) initDraft(forcedType || 'Sale');
    const f = VX.db.firm(), c = calcDraft();
    const selParty = f.parties.find(p => p.id === draft.partyId);
    const curBal = selParty ? VX.db.getPartyBalance(selParty.id) : 0;
    const projectedBal = curBal + (draft.type === 'Sale' ? c.balanceDue : 0);
    const limitExceeded = selParty && selParty.creditLimit > 0 && projectedBal > selParty.creditLimit;
    const ewayAlert = draft.type === 'Sale' && c.grandTotal >= 50000;

    const types = ['Sale', 'Purchase', 'Estimate', 'Challan', 'Sale Order', 'Sale Return', 'Purchase Return'];
    const typeLabels = { 'Sale': 'GST / टैक्स बिल (Sale)', 'Purchase': 'खरीद बिल (Purchase)', 'Estimate': 'कच्चा बिल (Estimate)', 'Challan': 'डिलीवरी चालान', 'Sale Order': 'सेल ऑर्डर', 'Sale Return': 'सेल रिटर्न (CN)', 'Purchase Return': 'खरीद रिटर्न (DN)' };

    let partyOpts = '<option value="">-- वॉक-इन / नकद ग्राहक या पार्टी चुनें --</option>' + f.parties.map(p => '<option value="' + p.id + '" ' + (draft.partyId === p.id ? 'selected' : '') + '>' + VX.utils.esc(p.name) + (p.route ? ' [' + VX.utils.esc(p.route) + ']' : '') + '</option>').join('');
    let itemOptsBase = '<option value="">-- आइटम चुनें --</option>' + f.items.map(it => '<option value="' + it.id + '">' + VX.utils.esc(it.name) + ' (स्टॉक: ' + it.stock + ' ' + VX.utils.esc(it.unit) + ')</option>').join('');
    let staffOpts = '<option value="">-- कोई सेल्समैन नहीं --</option>' + (f.staff || []).map(s => '<option value="' + s.id + '" ' + (draft.salesmanId === s.id ? 'selected' : '') + '>' + VX.utils.esc(s.name) + '</option>').join('');
    let stateOpts = VX.utils.GST_STATES.map(st => '<option value="' + st + '" ' + (draft.partyState === st ? 'selected' : '') + '>' + st + '</option>').join('');

    let rowsHTML = draft.items.map((row, idx) => {
      const it = f.items.find(x => x.id === row.itemId);
      const secToggle = (row.convRate > 1 && row.secUnit && row.secUnit !== row.baseUnit)
        ? '<select onchange="VX.billing.toggleRowUnit(' + idx + ', this.value)"><option value="base" ' + (!row.useSec ? 'selected' : '') + '>' + VX.utils.esc(row.baseUnit) + '</option><option value="sec" ' + (row.useSec ? 'selected' : '') + '>' + VX.utils.esc(row.secUnit) + '</option></select>'
        : '<input value="' + VX.utils.esc(row.unit || 'Pcs') + '" onchange="VX.billing.updateRow(' + idx + ',\'unit\',this.value)" style="width:58px;">';
      return '<tr>' +
        '<td style="min-width:210px;"><select onchange="VX.billing.pickItem(' + idx + ', this.value)">' + itemOptsBase.replace('value="' + row.itemId + '"', 'value="' + row.itemId + '" selected') + '</select><input placeholder="या कस्टम आइटम नाम लिखें" value="' + VX.utils.esc(row.name) + '" onchange="VX.billing.updateRow(' + idx + ',\'name\',this.value)" style="margin-top:4px;">' + (it && it.batchNo ? '<div style="font-size:0.72rem;color:var(--text-soft);margin-top:2px;">बैच: ' + VX.utils.esc(it.batchNo) + ' | Exp: ' + VX.utils.esc(it.expiry || '-') + '</div>' : '') + '</td>' +
        '<td style="width:82px;"><input value="' + VX.utils.esc(row.hsn) + '" placeholder="HSN" onchange="VX.billing.updateRow(' + idx + ',\'hsn\',this.value)"></td>' +
        '<td style="width:74px;">' + secToggle + '</td>' +
        '<td style="width:70px;"><input type="number" min="0" step="any" value="' + row.qty + '" onchange="VX.billing.updateRow(' + idx + ',\'qty\',this.value)"></td>' +
        '<td style="width:66px;"><input type="number" min="0" step="any" value="' + (row.freeQty || 0) + '" title="फ्री स्कीम (10+1)" onchange="VX.billing.updateRow(' + idx + ',\'freeQty\',this.value)"></td>' +
        '<td style="width:94px;"><input type="number" min="0" step="any" value="' + row.rate + '" onchange="VX.billing.updateRow(' + idx + ',\'rate\',this.value)"></td>' +
        '<td style="width:64px;"><input type="number" min="0" max="100" step="any" value="' + (row.discPct || 0) + '" onchange="VX.billing.updateRow(' + idx + ',\'discPct\',this.value)"></td>' +
        '<td style="width:70px;"><select ' + (!draft.isGst ? 'disabled' : '') + ' onchange="VX.billing.updateRow(' + idx + ',\'taxRate\',this.value)">' + [0,5,12,18,28].map(r => '<option value="' + r + '" ' + (Number(row.taxRate) === r ? 'selected' : '') + '>' + r + '%</option>').join('') + '</select></td>' +
        '<td class="text-right" style="font-weight:700;white-space:nowrap;">' + VX.utils.fmtINR(row.total) + '</td>' +
        '<td><button class="btn btn-xs btn-secondary" onclick="VX.billing.removeRow(' + idx + ')">✕</button></td>' +
      '</tr>';
    }).join('');

    let customInputs = (f.customFields || []).map(cf => '<div class="form-group" style="margin-bottom:0;"><label class="form-label">' + VX.utils.esc(cf) + '</label><input class="input input-sm" value="' + VX.utils.esc((draft.customValues && draft.customValues[cf]) || '') + '" onchange="VX.billing.setCustom(\'' + VX.utils.esc(cf) + '\',this.value)"></div>').join('');

    container.innerHTML =
      '<div class="tabs">' + types.map(t => '<button class="tab-btn ' + (draft.type === t ? 'active' : '') + '" onclick="VX.billing.switchType(\'' + t + '\')">' + typeLabels[t] + '</button>').join('') + '</div>' +
      (limitExceeded ? '<div class="card" style="background:var(--danger-soft);border-color:var(--danger);padding:12px 16px;margin-bottom:14px;">⚠️ <strong>क्रेडिट लिमिट अलर्ट:</strong> ' + VX.utils.esc(selParty.name) + ' का बकाया (' + VX.utils.fmtINR(projectedBal) + ') तय सीमा (' + VX.utils.fmtINR(selParty.creditLimit) + ') से अधिक हो रहा है!</div>' : '') +
      (ewayAlert ? '<div class="card" style="background:var(--warning-soft);border-color:var(--warning);padding:12px 16px;margin-bottom:14px;">🚚 <strong>E-Way Bill अलर्ट:</strong> बिल राशि ₹50,000 से अधिक है — कृपया माल भेजने से पहले ई-वे बिल जेनरेट करें।</div>' : '') +
      '<div class="card">' +
        '<div class="grid grid-4">' +
          '<div class="form-group"><label class="form-label">पार्टी / ग्राहक चुनें</label><select class="input" onchange="VX.billing.selectParty(this.value)">' + partyOpts + '</select>' + (selParty ? '<div style="font-size:0.78rem;margin-top:4px;">मौजूदा बकाया: <span class="' + (curBal >= 0 ? 'text-success' : 'text-danger') + '">' + VX.utils.fmtINR(curBal) + '</span></div>' : '') + '</div>' +
          '<div class="form-group"><label class="form-label">पार्टी का नाम (बिल पर प्रिंट)</label><input class="input" value="' + VX.utils.esc(draft.partyName) + '" placeholder="नकद ग्राहक / नाम" onchange="VX.billing.setField(\'partyName\',this.value)"></div>' +
          '<div class="form-group"><label class="form-label">मोबाइल नं. (WhatsApp)</label><input class="input" value="' + VX.utils.esc(draft.partyPhone) + '" placeholder="10 अंकों का नंबर" onchange="VX.billing.setField(\'partyPhone\',this.value)"></div>' +
          '<div class="form-group"><label class="form-label">बिल नंबर व तारीख</label><div style="display:flex;gap:6px;"><input class="input" value="' + VX.utils.esc(draft.docNo) + '" onchange="VX.billing.setField(\'docNo\',this.value)"><input type="date" class="input" value="' + draft.date + '" onchange="VX.billing.setField(\'date\',this.value)"></div></div>' +
        '</div>' +
        '<div class="grid grid-4" style="margin-top:4px;">' +
          '<div class="form-group"><label class="form-label">बिल प्रकार (GST / Non-GST)</label><select class="input" onchange="VX.billing.setGst(this.value===\'1\')"><option value="1" ' + (draft.isGst ? 'selected' : '') + '>GST टैक्स बिल (CGST/SGST/IGST)</option><option value="0" ' + (!draft.isGst ? 'selected' : '') + '>Non-GST / बिना टैक्स (कच्चा बिल)</option></select></div>' +
          '<div class="form-group"><label class="form-label">रेट लिस्ट (Marg Multi-Rate)</label><select class="input" onchange="VX.billing.setField(\'priceTier\',this.value)"><option value="wholesale" ' + (draft.priceTier === 'wholesale' ? 'selected' : '') + '>होलसेल रेट (Wholesale)</option><option value="retail" ' + (draft.priceTier === 'retail' ? 'selected' : '') + '>रिटेल रेट (Retail)</option><option value="mrp" ' + (draft.priceTier === 'mrp' ? 'selected' : '') + '>MRP रेट</option><option value="last" ' + (draft.priceTier === 'last' ? 'selected' : '') + '>पार्टी का पिछला रेट (Last Sold)</option></select></div>' +
          '<div class="form-group"><label class="form-label">सप्लाई राज्य (Place of Supply)</label><select class="input" onchange="VX.billing.setField(\'partyState\',this.value)">' + stateOpts + '</select></div>' +
          '<div class="form-group"><label class="form-label">फील्ड सेल्समैन (कमीशन ट्रैकिंग)</label><select class="input" onchange="VX.billing.setField(\'salesmanId\',this.value)">' + staffOpts + '</select></div>' +
        '</div>' +
        (customInputs ? '<div class="grid grid-3" style="margin-top:6px;">' + customInputs + '</div>' : '') +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">📦 आइटम व स्कीम (बारकोड स्कैनर / कोड से तुरंत जोड़ें)</h3><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><input id="vx-barcode-scan" class="input input-sm" style="width:230px;" placeholder="🔍 बारकोड या कोड स्कैन करके Enter दबाएँ..." onkeydown="if(event.key===\'Enter\'){event.preventDefault();VX.billing.scanAdd(this.value);this.value=\'\';}"><button class="btn btn-primary btn-sm" onclick="VX.billing.addRow()">+ नई लाइन जोड़ें</button></div></div>' +
        '<div class="table-wrap"><table class="data-table bill-grid-table"><thead><tr><th>आइटम / बैच</th><th>HSN</th><th>यूनिट</th><th>मात्रा (Qty)</th><th>फ्री (Scheme)</th><th>रेट (₹)</th><th>छूट %</th><th>GST %</th><th class="text-right">कुल (₹)</th><th></th></tr></thead><tbody>' + rowsHTML + '</tbody></table></div>' +
      '</div>' +
      '<div class="grid grid-2">' +
        '<div class="card">' +
          '<h3 class="card-title" style="margin-bottom:12px;">💳 स्प्लिट पेमेंट (Cash + UPI + Bank + उधार)</h3>' +
          '<div class="grid grid-3">' +
            '<div class="form-group"><label class="form-label">नकद (Cash ₹)</label><input type="number" class="input" value="' + draft.paidCash + '" onchange="VX.billing.setField(\'paidCash\',this.value)"></div>' +
            '<div class="form-group"><label class="form-label">UPI / PhonePe (₹)</label><input type="number" class="input" value="' + draft.paidUpi + '" onchange="VX.billing.setField(\'paidUpi\',this.value)"></div>' +
            '<div class="form-group"><label class="form-label">बैंक / चेक (₹)</label><input type="number" class="input" value="' + draft.paidBank + '" onchange="VX.billing.setField(\'paidBank\',this.value)"></div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
            '<button class="btn btn-sm btn-secondary" onclick="VX.billing.quickPay(\'cash\')">पूरा नकद (Full Cash)</button>' +
            '<button class="btn btn-sm btn-secondary" onclick="VX.billing.quickPay(\'upi\')">पूरा UPI</button>' +
            '<button class="btn btn-sm btn-secondary" onclick="VX.billing.quickPay(\'credit\')">पूरा उधार (Credit)</button>' +
          '</div>' +
          '<div class="form-group"><label class="form-label">नोट्स / रिमार्क्स</label><textarea class="input" rows="2" placeholder="जैसे: 10+1 स्कीम, गाड़ी नं., अगली बीट पर भुगतान..." onchange="VX.billing.setField(\'notes\',this.value)">' + VX.utils.esc(draft.notes) + '</textarea></div>' +
        '</div>' +
        '<div class="card">' +
          '<h3 class="card-title" style="margin-bottom:12px;">🧾 बिल टोटल व टैक्स सारांश</h3>' +
          '<div style="display:flex;flex-direction:column;gap:8px;font-size:0.92rem;">' +
            '<div style="display:flex;justify-content:space-between;"><span>टैक्सेबल राशि (Sub-Total):</span><strong>' + VX.utils.fmtINR(c.subTotal) + '</strong></div>' +
            (draft.isGst ? (c.interState ? '<div style="display:flex;justify-content:space-between;"><span>IGST (अंतर-राज्यीय):</span><strong>' + VX.utils.fmtINR(c.igst) + '</strong></div>' : '<div style="display:flex;justify-content:space-between;"><span>CGST + SGST:</span><strong>' + VX.utils.fmtINR(c.cgst) + ' + ' + VX.utils.fmtINR(c.sgst) + '</strong></div>') : '') +
            '<div style="display:flex;justify-content:space-between;align-items:center;"><span>बिल डिस्काउंट (₹):</span><input type="number" class="input input-sm" style="width:120px;text-align:right;" value="' + draft.billDiscount + '" onchange="VX.billing.setField(\'billDiscount\',this.value)"></div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;"><span>भाड़ा / पैकिंग चार्ज (₹):</span><input type="number" class="input input-sm" style="width:120px;text-align:right;" value="' + draft.otherCharges + '" onchange="VX.billing.setField(\'otherCharges\',this.value)"></div>' +
            '<div style="display:flex;justify-content:space-between;color:var(--text-soft);font-size:0.84rem;"><span>राउंड-ऑफ (Round Off):</span><span>' + VX.utils.fmtINR(c.roundOff, true) + '</span></div>' +
            '<hr style="border:none;border-top:1px solid var(--border);margin:4px 0;">' +
            '<div style="display:flex;justify-content:space-between;font-size:1.3rem;font-weight:850;color:var(--primary);"><span>कुल देय राशि (Grand Total):</span><span>' + VX.utils.fmtINR(c.grandTotal) + '</span></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:0.9rem;"><span>प्राप्त राशि: <strong class="text-success">' + VX.utils.fmtINR(c.paidTotal) + '</strong></span><span>बाकी उधार: <strong class="text-danger">' + VX.utils.fmtINR(c.balanceDue) + '</strong></span></div>' +
            '<div style="font-size:0.78rem;color:var(--text-soft);">' + VX.utils.amountInWords(c.grandTotal) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap;">' +
            '<button class="btn btn-primary" style="flex:1;" onclick="VX.billing.saveInvoice(false)">💾 सेव करें</button>' +
            '<button class="btn btn-success" style="flex:1;" onclick="VX.billing.saveInvoice(true)">🖨️ सेव व प्रिंट (Ctrl+Enter)</button>' +
            '<button class="btn btn-secondary" onclick="VX.billing.resetForm()">🔄 नया बिल</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function refresh() { const el = document.getElementById('page-content'); if (el && VX.app.currentPage() === 'billing') renderForm(el); }
  function switchType(t) { initDraft(t); refresh(); }
  function resetForm() { initDraft(draft ? draft.type : 'Sale'); refresh(); }
  function setField(k, v) { draft[k] = (['billDiscount','otherCharges','paidCash','paidUpi','paidBank'].includes(k)) ? VX.utils.num(v) : v; refresh(); }
  function setGst(val) { draft.isGst = val; refresh(); }
  function setCustom(k, v) { draft.customValues = draft.customValues || {}; draft.customValues[k] = v; }
  function selectParty(pid) {
    const p = VX.db.firm().parties.find(x => x.id === pid);
    draft.partyId = pid;
    if (p) { draft.partyName = p.name; draft.partyPhone = p.phone || ''; draft.partyGstin = p.gstin || ''; draft.partyState = p.state || VX.db.firm().state; draft.route = p.route || ''; if (p.priceTier) draft.priceTier = p.priceTier; }
    refresh();
  }
  function pickItem(idx, itemId) {
    const it = VX.db.firm().items.find(x => x.id === itemId), row = draft.items[idx];
    if (!it || !row) return;
    row.itemId = it.id; row.name = it.name; row.hsn = it.hsn || ''; row.batchNo = it.batchNo || ''; row.expiry = it.expiry || '';
    row.baseUnit = it.unit || 'Pcs'; row.secUnit = it.secUnit || it.unit || 'Pcs'; row.convRate = VX.utils.num(it.convRate) || 1;
    row.useSec = false; row.unit = row.baseUnit; row.purchasePrice = VX.utils.num(it.purchasePrice); row.taxRate = VX.utils.num(it.taxRate);
    if (draft.type === 'Purchase' || draft.type === 'Purchase Return') row.rate = VX.utils.num(it.purchasePrice);
    else {
      let chosen = VX.utils.num(it.salePrice);
      if (draft.priceTier === 'wholesale' && it.wholesalePrice) chosen = VX.utils.num(it.wholesalePrice);
      else if (draft.priceTier === 'mrp' && it.mrp) chosen = VX.utils.num(it.mrp);
      else if (draft.priceTier === 'last') { const lr = findLastRateForParty(draft.partyId, it.id); if (lr !== null) chosen = lr; }
      row.rate = chosen;
    }
    refresh();
  }
  function toggleRowUnit(idx, mode) {
    const row = draft.items[idx], it = VX.db.firm().items.find(x => x.id === row.itemId);
    if (!row || !it) return;
    const conv = VX.utils.num(row.convRate) || 1;
    if (mode === 'sec' && !row.useSec) { row.useSec = true; row.unit = row.secUnit; row.rate = Math.round((row.rate / conv) * 100) / 100; row.purchasePrice = Math.round((VX.utils.num(it.purchasePrice) / conv) * 100) / 100; }
    else if (mode === 'base' && row.useSec) { row.useSec = false; row.unit = row.baseUnit; row.rate = Math.round((row.rate * conv) * 100) / 100; row.purchasePrice = VX.utils.num(it.purchasePrice); }
    refresh();
  }
  function scanAdd(code) {
    const q = String(code || '').trim().toLowerCase(); if (!q) return;
    const it = VX.db.firm().items.find(x => (x.code && x.code.toLowerCase() === q) || x.name.toLowerCase().includes(q));
    if (!it) { VX.utils.toast('कोड "' + code + '" का कोई आइटम नहीं मिला!', 'warning'); return; }
    const existingRow = draft.items.find(r => r.itemId === it.id && !r.useSec);
    if (existingRow) { existingRow.qty = VX.utils.num(existingRow.qty) + 1; refresh(); VX.utils.toast(it.name + ' की मात्रा +1 हुई', 'success'); return; }
    let idx = draft.items.findIndex(r => !r.itemId && !r.name);
    if (idx < 0) { addBlankRow(); idx = draft.items.length - 1; }
    pickItem(idx, it.id);
    VX.utils.toast(it.name + ' बिल में जुड़ गया!', 'success');
  }
  function updateRow(idx, field, val) { const row = draft.items[idx]; if (!row) return; row[field] = ['qty','freeQty','rate','discPct','taxRate'].includes(field) ? VX.utils.num(val) : val; refresh(); }
  function addRow() { addBlankRow(); refresh(); }
  function removeRow(idx) { if (draft.items.length <= 1) { draft.items = []; addBlankRow(); } else draft.items.splice(idx, 1); refresh(); }
  function quickPay(mode) { const c = calcDraft(); draft.paidCash = 0; draft.paidUpi = 0; draft.paidBank = 0; if (mode === 'cash') draft.paidCash = c.grandTotal; else if (mode === 'upi') draft.paidUpi = c.grandTotal; refresh(); }
  function adjustStockForInvoice(inv, multiplier) {
    const f = VX.db.firm();
    let dir = (inv.type === 'Sale' || inv.type === 'Purchase Return') ? -1 : ((inv.type === 'Purchase' || inv.type === 'Sale Return') ? 1 : 0);
    if (!dir) return;
    (inv.items || []).forEach(row => {
      if (!row.itemId) return;
      const it = f.items.find(x => x.id === row.itemId);
      if (!it) return;
      const totalUnits = VX.utils.num(row.qty) + VX.utils.num(row.freeQty);
      const baseDelta = row.useSec && row.convRate > 1 ? (totalUnits / row.convRate) : totalUnits;
      it.stock = Math.round((VX.utils.num(it.stock) + dir * multiplier * baseDelta) * 100) / 100;
    });
  }
  function saveInvoice(andPrint) {
    const validItems = draft.items.filter(r => (r.name && r.name.trim()) && (VX.utils.num(r.qty) > 0 || VX.utils.num(r.freeQty) > 0));
    if (!validItems.length) { VX.utils.toast('कृपया कम से कम 1 आइटम चुनें!', 'error'); return; }
    draft.items = validItems;
    const c = calcDraft(), f = VX.db.firm();
    const record = Object.assign({}, draft, c, {
      partyName: draft.partyName || 'नकद ग्राहक (Cash)',
      paymentMode: (draft.paidCash > 0 && (draft.paidUpi > 0 || draft.paidBank > 0)) ? 'Split' : (draft.paidUpi > 0 ? 'UPI' : (draft.paidBank > 0 ? 'Bank' : (draft.paidCash > 0 ? 'Cash' : 'Credit')))
    });
    if (editingId) {
      const idx = f.invoices.findIndex(x => x.id === editingId);
      if (idx >= 0) { adjustStockForInvoice(f.invoices[idx], -1); f.invoices[idx] = record; adjustStockForInvoice(record, 1); VX.db.logAudit('Billing', 'Edit', record.type + ' ' + record.docNo + ' अपडेट हुआ'); }
    } else {
      f.invoices.push(record); adjustStockForInvoice(record, 1); VX.db.logAudit('Billing', 'Create', record.type + ' ' + record.docNo + ' बना (' + VX.utils.fmtINR(record.grandTotal) + ')');
    }
    VX.db.save(); VX.utils.toast('बिल ' + record.docNo + ' सफलतापूर्वक सेव हो गया!', 'success');
    const savedId = record.id; initDraft(record.type); refresh();
    if (andPrint) showPrintChoice(savedId);
  }
  function showPrintChoice(invId) {
    const inv = VX.db.firm().invoices.find(x => x.id === invId); if (!inv) return;
    VX.utils.openModal('प्रिंट / WhatsApp विकल्प — ' + inv.docNo,
      '<div style="text-align:center;margin-bottom:14px;"><strong>' + VX.utils.esc(inv.partyName) + '</strong> • राशि: <strong style="color:var(--primary);font-size:1.15rem;">' + VX.utils.fmtINR(inv.grandTotal) + '</strong></div>' +
      '<div class="grid grid-2">' +
        '<button class="btn btn-primary" onclick="VX.billing.printInvoice(\'' + inv.id + '\',\'a4\')">📄 A4 GST टैक्स इनवॉइस (QR सहित)</button>' +
        '<button class="btn btn-secondary" onclick="VX.billing.printInvoice(\'' + inv.id + '\',\'a5\')">📑 A5 हाफ-पेज कॉम्पैक्ट बिल</button>' +
        '<button class="btn btn-secondary" onclick="VX.billing.printInvoice(\'' + inv.id + '\',\'thermal80\')">🧾 3-इंच (80mm) थर्मल POS रसीद</button>' +
        '<button class="btn btn-secondary" onclick="VX.billing.printInvoice(\'' + inv.id + '\',\'thermal58\')">🧾 2-इंच (58mm) मिनी थर्मल रसीद</button>' +
      '</div><div style="margin-top:14px;text-align:center;"><button class="btn btn-whatsapp" style="width:100%;" onclick="VX.billing.shareWhatsApp(\'' + inv.id + '\')">💬 WhatsApp पर बिल व UPI लिंक भेजें</button></div>'
    );
  }
  function printInvoice(invId, format) {
    const f = VX.db.firm(), inv = f.invoices.find(x => x.id === invId); if (!inv) return;
    VX.utils.closeModal();
    const upiUrl = f.upiId ? ('upi://pay?pa=' + encodeURIComponent(f.upiId) + '&pn=' + encodeURIComponent(f.name) + '&am=' + inv.grandTotal + '&cu=INR&tn=' + encodeURIComponent(inv.docNo)) : '';
    const qrSVG = upiUrl ? VX.utils.qrCodeSVG(upiUrl, format.startsWith('thermal') ? 95 : 105) : '';
    if (format === 'thermal80' || format === 'thermal58') {
      const itemsHtml = inv.items.map(it => '<tr><td>' + VX.utils.esc(it.name) + (it.freeQty ? ' (+' + it.freeQty + ' फ्री)' : '') + '</td><td style="text-align:right;">' + it.qty + '</td><td style="text-align:right;">' + it.rate + '</td><td style="text-align:right;">' + it.total.toFixed(2) + '</td></tr>').join('');
      const html = '<div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;"><div style="font-weight:bold;font-size:14px;">' + VX.utils.esc(f.name) + '</div><div>' + VX.utils.esc(f.address) + '</div><div>Mob: ' + VX.utils.esc(f.phone) + (f.gstin ? ' | GSTIN: ' + VX.utils.esc(f.gstin) : '') + '</div></div><div style="margin:6px 0;border-bottom:1px dashed #000;padding-bottom:6px;"><div>Bill: <b>' + VX.utils.esc(inv.docNo) + '</b> | Dt: ' + VX.utils.fmtDate(inv.date) + '</div><div>Party: <b>' + VX.utils.esc(inv.partyName) + '</b></div></div><table style="width:100%;border-collapse:collapse;font-size:10px;"><thead><tr style="border-bottom:1px dashed #000;"><th style="text-align:left;">Item</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amt</th></tr></thead><tbody>' + itemsHtml + '</tbody></table><div style="border-top:1px dashed #000;margin-top:6px;padding-top:6px;text-align:right;">' + (inv.isGst ? '<div>Tax (GST): ' + VX.utils.fmtINR(inv.totalTax) + '</div>' : '') + '<div style="font-size:14px;font-weight:bold;">TOTAL: ' + VX.utils.fmtINR(inv.grandTotal) + '</div><div>Paid: ' + VX.utils.fmtINR(inv.paidTotal) + ' | Bal: ' + VX.utils.fmtINR(inv.balanceDue) + '</div></div>' + (qrSVG ? '<div style="text-align:center;margin-top:8px;">' + qrSVG + '<div style="font-size:9px;">Scan & Pay via UPI</div></div>' : '') + '<div style="text-align:center;margin-top:8px;border-top:1px dashed #000;padding-top:5px;">धन्यवाद! फिर पधारें 🙏</div>';
      VX.utils.printHTML(html, format === 'thermal58' ? 'print-thermal-58' : 'print-thermal-80'); return;
    }
    const title = inv.isGst ? (inv.type === 'Sale' ? 'TAX INVOICE' : inv.type.toUpperCase()) : (inv.type === 'Estimate' ? 'ESTIMATE / QUOTATION' : 'BILL OF SUPPLY');
    const rows = inv.items.map((it, i) => '<tr><td>' + (i + 1) + '</td><td><strong>' + VX.utils.esc(it.name) + '</strong>' + (it.batchNo ? '<br><small>Batch: ' + VX.utils.esc(it.batchNo) + ' | Exp: ' + VX.utils.esc(it.expiry || '-') + '</small>' : '') + '</td><td>' + VX.utils.esc(it.hsn || '-') + '</td><td style="text-align:right;">' + it.qty + ' ' + VX.utils.esc(it.unit) + (it.freeQty ? '<br><small>+' + it.freeQty + ' Free</small>' : '') + '</td><td style="text-align:right;">' + it.rate.toFixed(2) + '</td><td style="text-align:right;">' + (it.discPct || 0) + '%</td>' + (inv.isGst ? '<td style="text-align:right;">' + it.taxRate + '%<br><small>' + it.taxAmt.toFixed(2) + '</small></td>' : '') + '<td style="text-align:right;font-weight:bold;">' + it.total.toFixed(2) + '</td></tr>').join('');
    const hsnMap = {};
    inv.items.forEach(it => { const k = (it.hsn || 'N/A') + '_' + it.taxRate; if (!hsnMap[k]) hsnMap[k] = { hsn: it.hsn || 'N/A', rate: it.taxRate, taxable: 0, tax: 0 }; hsnMap[k].taxable += it.taxable; hsnMap[k].tax += it.taxAmt; });
    const hsnRows = Object.values(hsnMap).map(h => '<tr><td>' + VX.utils.esc(h.hsn) + '</td><td style="text-align:right;">' + h.taxable.toFixed(2) + '</td><td style="text-align:right;">' + h.rate + '%</td>' + (inv.interState ? '<td style="text-align:right;">' + h.tax.toFixed(2) + '</td>' : '<td style="text-align:right;">' + (h.tax / 2).toFixed(2) + '</td><td style="text-align:right;">' + (h.tax / 2).toFixed(2) + '</td>') + '<td style="text-align:right;">' + h.tax.toFixed(2) + '</td></tr>').join('');
    const customHtml = inv.customValues ? Object.entries(inv.customValues).filter(([k, v]) => v).map(([k, v]) => '<span><b>' + VX.utils.esc(k) + ':</b> ' + VX.utils.esc(v) + '</span>').join(' &nbsp;|&nbsp; ') : '';
    const a4Html = '<div style="border:2px solid #0f172a;padding:14px;"><div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:10px;"><div style="display:flex;gap:12px;align-items:center;">' + (f.logoDataUrl ? '<img src="' + f.logoDataUrl + '" style="max-height:60px;max-width:90px;object-fit:contain;">' : '') + '<div><div style="font-size:20px;font-weight:900;color:#0f766e;">' + VX.utils.esc(f.name) + '</div><div style="font-size:11px;">' + VX.utils.esc(f.tagline || '') + '</div><div style="font-size:11px;">' + VX.utils.esc(f.address) + '</div><div style="font-size:11px;"><b>Ph:</b> ' + VX.utils.esc(f.phone) + ' | <b>GSTIN:</b> ' + VX.utils.esc(f.gstin || 'Unregistered') + ' | <b>State:</b> ' + VX.utils.esc(f.state) + '</div></div></div><div style="text-align:right;"><div style="font-size:16px;font-weight:900;background:#0f172a;color:#fff;padding:4px 12px;display:inline-block;">' + title + '</div><div style="margin-top:6px;"><b>Invoice No:</b> ' + VX.utils.esc(inv.docNo) + '</div><div><b>Date:</b> ' + VX.utils.fmtDate(inv.date) + '</div></div></div><div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #94a3b8;"><div><b>Bill To:</b><br><span style="font-size:14px;font-weight:bold;">' + VX.utils.esc(inv.partyName) + '</span><br>Mob: ' + VX.utils.esc(inv.partyPhone || '-') + (inv.partyGstin ? ' | GSTIN: ' + VX.utils.esc(inv.partyGstin) : '') + '<br>State: ' + VX.utils.esc(inv.partyState || f.state) + '</div><div style="text-align:right;font-size:11px;">' + customHtml + '</div></div><table class="p-table"><thead><tr><th>#</th><th>Item Description</th><th>HSN</th><th style="text-align:right;">Qty</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Disc</th>' + (inv.isGst ? '<th style="text-align:right;">GST</th>' : '') + '<th style="text-align:right;">Amount</th></tr></thead><tbody>' + rows + '</tbody></table><div style="display:flex;justify-content:space-between;margin-top:12px;gap:14px;"><div style="flex:1.2;"><div style="margin-bottom:8px;"><b>Amount in Words:</b><br>' + VX.utils.amountInWords(inv.grandTotal) + '</div>' + (inv.isGst ? '<table class="p-table" style="font-size:10px;"><thead><tr><th>HSN</th><th>Taxable</th><th>Rate</th>' + (inv.interState ? '<th>IGST</th>' : '<th>CGST</th><th>SGST</th>') + '<th>Total Tax</th></tr></thead><tbody>' + hsnRows + '</tbody></table>' : '') + '<div style="margin-top:8px;font-size:10px;"><b>Bank:</b> ' + VX.utils.esc(f.bankName) + ' | A/c: ' + VX.utils.esc(f.bankAcc) + ' | IFSC: ' + VX.utils.esc(f.bankIfsc) + '</div><div style="margin-top:6px;font-size:10px;white-space:pre-line;"><b>Terms:</b><br>' + VX.utils.esc(f.printTerms) + '</div></div><div style="flex:0.85;"><table class="p-table"><tr><td>Sub Total</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.subTotal) + '</td></tr>' + (inv.isGst ? (inv.interState ? '<tr><td>IGST</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.igst) + '</td></tr>' : '<tr><td>CGST / SGST</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.cgst) + ' / ' + VX.utils.fmtINR(inv.sgst) + '</td></tr>') : '') + (inv.billDiscount ? '<tr><td>Bill Discount</td><td style="text-align:right;">-' + VX.utils.fmtINR(inv.billDiscount) + '</td></tr>' : '') + (inv.otherCharges ? '<tr><td>Other Charges</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.otherCharges) + '</td></tr>' : '') + '<tr><td>Round Off</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.roundOff, true) + '</td></tr><tr style="font-size:14px;font-weight:900;background:#f1f5f9;"><td>GRAND TOTAL</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.grandTotal) + '</td></tr><tr><td>Received / Balance</td><td style="text-align:right;">' + VX.utils.fmtINR(inv.paidTotal) + ' / <b>' + VX.utils.fmtINR(inv.balanceDue) + '</b></td></tr></table><div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:12px;">' + (qrSVG ? '<div style="text-align:center;">' + qrSVG + '<div style="font-size:9px;">Scan to Pay UPI</div></div>' : '<div></div>') + '<div style="text-align:center;">' + (f.signDataUrl ? '<img src="' + f.signDataUrl + '" style="max-height:46px;"><br>' : '<br><br>') + '<div style="border-top:1px solid #333;padding-top:3px;font-size:10px;">For ' + VX.utils.esc(f.name) + '<br><b>Authorized Signatory</b></div></div></div></div></div></div>';
    VX.utils.printHTML(a4Html, format === 'a5' ? 'print-a5' : 'print-a4');
  }
  function shareWhatsApp(invId) {
    const f = VX.db.firm(), inv = f.invoices.find(x => x.id === invId); if (!inv) return;
    const itemLines = inv.items.map((it, i) => (i + 1) + '. ' + it.name + ' x ' + it.qty + ' ' + it.unit + (it.freeQty ? ' (+' + it.freeQty + ' फ्री)' : '') + ' = ' + VX.utils.fmtINR(it.total)).join('\n');
    VX.utils.openWhatsApp(inv.partyPhone, 'नमस्ते ' + inv.partyName + ' जी,\n*' + f.name + '* से आपका बिल:\n\n📄 बिल नं.: ' + inv.docNo + '\n📅 तारीख: ' + VX.utils.fmtDate(inv.date) + '\n\n' + itemLines + '\n\n💰 *कुल राशि:* ' + VX.utils.fmtINR(inv.grandTotal) + '\n✅ प्राप्त: ' + VX.utils.fmtINR(inv.paidTotal) + '\n⏳ *बाकी उधार:* ' + VX.utils.fmtINR(inv.balanceDue) + (f.upiId ? '\n\n📲 UPI ID: ' + f.upiId : '') + '\n\nधन्यवाद 🙏');
  }
  function renderList(container) {
    const f = VX.db.firm();
    const rows = f.invoices.slice().reverse().filter(inv => {
      if (listFilter.type !== 'ALL' && inv.type !== listFilter.type) return false;
      if (listFilter.q) { const q = listFilter.q.toLowerCase(); return (inv.docNo || '').toLowerCase().includes(q) || (inv.partyName || '').toLowerCase().includes(q) || (inv.route || '').toLowerCase().includes(q); }
      return true;
    });
    const totAmt = rows.reduce((s, x) => s + VX.utils.num(x.grandTotal), 0), totDue = rows.reduce((s, x) => s + VX.utils.num(x.balanceDue), 0);
    container.innerHTML = '<div class="card"><div class="card-header"><h3 class="card-title">📑 सभी बिल, चालान, एस्टीमेट व रिटर्न (' + rows.length + ')</h3><div style="display:flex;gap:8px;flex-wrap:wrap;"><input class="input input-sm" style="width:210px;" placeholder="बिल नं., पार्टी या रूट खोजें..." value="' + VX.utils.esc(listFilter.q) + '" oninput="VX.billing.setListFilter(\'q\',this.value)"><select class="input input-sm" style="width:160px;" onchange="VX.billing.setListFilter(\'type\',this.value)">' + ['ALL','Sale','Purchase','Estimate','Challan','Sale Order','Sale Return','Purchase Return'].map(t => '<option value="' + t + '" ' + (listFilter.type === t ? 'selected' : '') + '>' + (t === 'ALL' ? 'सभी प्रकार' : t) + '</option>').join('') + '</select><button class="btn btn-primary btn-sm" onclick="VX.app.go(\'billing\')">+ नया बिल बनाएँ</button></div></div><div style="display:flex;gap:18px;margin-bottom:12px;font-size:0.9rem;"><span>कुल राशि: <strong>' + VX.utils.fmtINR(totAmt) + '</strong></span><span>कुल बकाया: <strong class="text-danger">' + VX.utils.fmtINR(totDue) + '</strong></span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>तारीख</th><th>बिल नं.</th><th>प्रकार</th><th>पार्टी / रूट</th><th class="text-right">कुल राशि</th><th class="text-right">प्राप्त</th><th class="text-right">बकाया</th><th>एक्शन</th></tr></thead><tbody>' + (rows.length ? rows.map(inv => '<tr><td>' + VX.utils.fmtDate(inv.date) + '</td><td><strong>' + VX.utils.esc(inv.docNo) + '</strong></td><td><span class="badge ' + (inv.type === 'Sale' ? 'badge-success' : (inv.type === 'Purchase' ? 'badge-primary' : 'badge-warning')) + '">' + VX.utils.esc(inv.type) + '</span></td><td><strong>' + VX.utils.esc(inv.partyName) + '</strong>' + (inv.route ? '<div class="text-muted" style="font-size:0.75rem;">रूट: ' + VX.utils.esc(inv.route) + '</div>' : '') + '</td><td class="text-right"><strong>' + VX.utils.fmtINR(inv.grandTotal) + '</strong></td><td class="text-right text-success">' + VX.utils.fmtINR(inv.paidTotal) + '</td><td class="text-right ' + (inv.balanceDue > 0 ? 'text-danger' : 'text-muted') + '">' + VX.utils.fmtINR(inv.balanceDue) + '</td><td style="white-space:nowrap;"><button class="btn btn-xs btn-primary" onclick="VX.billing.showPrintChoice(\'' + inv.id + '\')">🖨️</button> <button class="btn btn-xs btn-whatsapp" onclick="VX.billing.shareWhatsApp(\'' + inv.id + '\')">💬</button> <button class="btn btn-xs btn-secondary" onclick="VX.billing.editInvoice(\'' + inv.id + '\')">✏️</button> ' + ((inv.type === 'Estimate' || inv.type === 'Challan' || inv.type === 'Sale Order') ? '<button class="btn btn-xs btn-success" onclick="VX.billing.convertToSale(\'' + inv.id + '\')">➡️बिल</button> ' : '') + '<button class="btn btn-xs btn-danger" onclick="VX.billing.deleteInvoice(\'' + inv.id + '\')">🗑️</button></td></tr>').join('') : '<tr><td colspan="8" class="text-center text-muted" style="padding:28px;">कोई बिल नहीं मिला।</td></tr>') + '</tbody></table></div></div>';
  }
  function setListFilter(k, v) { listFilter[k] = v; renderList(document.getElementById('page-content')); }
  function editInvoice(id) { const inv = VX.db.firm().invoices.find(x => x.id === id); if (!inv) return; initDraft(inv.type, inv); VX.app.go('billing'); }
  function convertToSale(id) {
    const inv = VX.db.firm().invoices.find(x => x.id === id); if (!inv) return;
    const copy = JSON.parse(JSON.stringify(inv)); copy.id = VX.utils.uid('inv'); copy.type = 'Sale'; copy.isGst = true; copy.docNo = VX.db.nextDocNo('Sale'); copy.date = VX.utils.todayISO();
    editingId = null; draft = copy; VX.utils.toast('नए GST सेल बिल में बदल दिया गया — जांच कर सेव करें।', 'success'); VX.app.go('billing');
  }
  function deleteInvoice(id) {
    if (!confirm('क्या आप वाकई इस बिल को हटाना चाहते हैं? स्टॉक स्वतः वापस एडजस्ट हो जाएगा।')) return;
    const f = VX.db.firm(), idx = f.invoices.findIndex(x => x.id === id); if (idx < 0) return;
    const inv = f.invoices[idx]; adjustStockForInvoice(inv, -1); f.invoices.splice(idx, 1);
    VX.db.logAudit('Billing', 'Delete', inv.type + ' ' + inv.docNo + ' हटाया गया।'); VX.db.save();
    VX.utils.toast('बिल हटा दिया गया और स्टॉक वापस समायोजित हो गया।', 'warning'); renderList(document.getElementById('page-content'));
  }
  return { initDraft, renderForm, renderList, switchType, resetForm, setField, setGst, setCustom, selectParty, pickItem, toggleRowUnit, scanAdd, updateRow, addRow, removeRow, quickPay, saveInvoice, showPrintChoice, printInvoice, shareWhatsApp, setListFilter, editInvoice, convertToSale, deleteInvoice };
})();
