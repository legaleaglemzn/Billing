window.VX = window.VX || {};

VX.khata = (function() {
  let partyQ = '', partyFilter = 'ALL', routeFilter = 'ALL', payTab = 'payments';

  function renderParties(container) {
    const f = VX.db.firm();
    let totalRec = 0, totalPay = 0;
    const enriched = f.parties.map(p => {
      const bal = VX.db.getPartyBalance(p.id);
      if (bal > 0) totalRec += bal; else if (bal < 0) totalPay += Math.abs(bal);
      return Object.assign({}, p, { bal });
    });
    const filtered = enriched.filter(p => {
      if (partyFilter === 'REC' && p.bal <= 0) return false;
      if (partyFilter === 'PAY' && p.bal >= 0) return false;
      if (routeFilter !== 'ALL' && (p.route || '') !== routeFilter) return false;
      if (partyQ) { const q = partyQ.toLowerCase(); return (p.name || '').toLowerCase().includes(q) || (p.phone || '').includes(q) || (p.route || '').toLowerCase().includes(q) || (p.gstin || '').toLowerCase().includes(q); }
      return true;
    });
    const routes = Array.from(new Set((f.routes || []).concat(f.parties.map(p => p.route).filter(Boolean))));
    container.innerHTML =
      '<div class="grid grid-3" style="margin-bottom:16px;"><div class="kpi-card kpi-accent-green"><div class="kpi-label">कुल लेना है (Receivable / उधार)</div><div class="kpi-value text-success">' + VX.utils.fmtINR(totalRec) + '</div><div class="kpi-sub">बाज़ार से आने वाला कुल पैसा</div></div><div class="kpi-card kpi-accent-red"><div class="kpi-label">कुल देना है (Payable / सप्लायर)</div><div class="kpi-value text-danger">' + VX.utils.fmtINR(totalPay) + '</div><div class="kpi-sub">सप्लायर्स को देय राशि</div></div><div class="kpi-card kpi-accent-teal"><div class="kpi-label">नेट मार्केट बैलेंस</div><div class="kpi-value">' + VX.utils.fmtINR(totalRec - totalPay) + '</div><div class="kpi-sub">कुल पार्टियाँ: ' + f.parties.length + '</div></div></div>' +
      '<div class="card"><div class="card-header"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><input class="input input-sm" style="width:210px;" placeholder="पार्टी, फोन, रूट खोजें..." value="' + VX.utils.esc(partyQ) + '" oninput="VX.khata.setPartyFilter(\'q\',this.value)"><select class="input input-sm" style="width:155px;" onchange="VX.khata.setPartyFilter(\'type\',this.value)"><option value="ALL" ' + (partyFilter === 'ALL' ? 'selected' : '') + '>सभी पार्टियाँ</option><option value="REC" ' + (partyFilter === 'REC' ? 'selected' : '') + '>लेना है (उधार)</option><option value="PAY" ' + (partyFilter === 'PAY' ? 'selected' : '') + '>देना है (सप्लायर)</option></select><select class="input input-sm" style="width:155px;" onchange="VX.khata.setPartyFilter(\'route\',this.value)"><option value="ALL">सभी रूट / बीट</option>' + routes.map(r => '<option value="' + VX.utils.esc(r) + '" ' + (routeFilter === r ? 'selected' : '') + '>' + VX.utils.esc(r) + '</option>').join('') + '</select></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-warning btn-sm" onclick="VX.khata.printBeatSheet()">📋 उगाही पर्ची (Beat Sheet)</button><button class="btn btn-secondary btn-sm" onclick="VX.khata.exportParties()">📥 Excel/CSV</button><button class="btn btn-primary btn-sm" onclick="VX.khata.openPartyModal()">+ नई पार्टी जोड़ें</button></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>पार्टी का नाम / पता</th><th>मोबाइल / GSTIN</th><th>रूट / बीट</th><th class="text-right">क्रेडिट लिमिट</th><th class="text-right">मौजूदा बैलेंस</th><th>एक्शन</th></tr></thead><tbody>' +
      (filtered.length ? filtered.map(p => {
        const over = p.creditLimit > 0 && p.bal > p.creditLimit;
        return '<tr><td><strong>' + VX.utils.esc(p.name) + '</strong> <span class="badge badge-neutral">' + VX.utils.esc(p.type || 'Customer') + '</span>' + (over ? ' <span class="badge badge-danger">लिमिट पार</span>' : '') + '<div class="text-muted" style="font-size:0.75rem;">' + VX.utils.esc(p.address || '') + '</div></td><td>' + VX.utils.esc(p.phone || '-') + (p.gstin ? '<div class="text-muted" style="font-size:0.74rem;">' + VX.utils.esc(p.gstin) + '</div>' : '') + '</td><td><span class="badge badge-primary">' + VX.utils.esc(p.route || '-') + '</span></td><td class="text-right">' + (p.creditLimit ? VX.utils.fmtINR(p.creditLimit) : '-') + '</td><td class="text-right"><strong class="' + (p.bal > 0 ? 'text-success' : (p.bal < 0 ? 'text-danger' : 'text-muted')) + '">' + VX.utils.fmtINR(Math.abs(p.bal)) + '</strong><div style="font-size:0.72rem;" class="text-muted">' + (p.bal > 0 ? 'लेना है (Dr)' : (p.bal < 0 ? 'देना है (Cr)' : 'साफ (Settled)')) + '</div></td><td style="white-space:nowrap;"><button class="btn btn-xs btn-primary" onclick="VX.khata.viewLedger(\'' + p.id + '\')">📒 खाता</button> <button class="btn btn-xs btn-success" onclick="VX.khata.openPaymentModal(\'' + (p.bal >= 0 ? 'In' : 'Out') + '\',\'' + p.id + '\')">💰 जमा</button> ' + (p.bal > 0 ? '<button class="btn btn-xs btn-whatsapp" onclick="VX.khata.sendReminder(\'' + p.id + '\')">💬</button> ' : '') + '<button class="btn btn-xs btn-secondary" onclick="VX.khata.openPartyModal(\'' + p.id + '\')">✏️</button> <button class="btn btn-xs btn-danger" onclick="VX.khata.deleteParty(\'' + p.id + '\')">🗑️</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="text-center text-muted" style="padding:28px;">कोई पार्टी नहीं मिली।</td></tr>') + '</tbody></table></div></div>';
  }
  function setPartyFilter(k, v) { if (k === 'q') partyQ = v; else if (k === 'type') partyFilter = v; else if (k === 'route') routeFilter = v; renderParties(document.getElementById('page-content')); }
  function openPartyModal(pid) {
    const f = VX.db.firm(), p = pid ? f.parties.find(x => x.id === pid) : { name: '', type: 'Customer', phone: '', gstin: '', state: f.state || '09-Uttar Pradesh', address: '', route: (f.routes && f.routes[0]) || '', openingBal: 0, creditLimit: 0, priceTier: 'wholesale' };
    const stateOpts = VX.utils.GST_STATES.map(s => '<option value="' + s + '" ' + (p.state === s ? 'selected' : '') + '>' + s + '</option>').join('');
    VX.utils.openModal(pid ? 'पार्टी एडिट करें' : 'नई पार्टी / ग्राहक जोड़ें',
      '<div class="grid grid-2"><div class="form-group"><label class="form-label">पार्टी का नाम *</label><input id="pm-name" class="input" value="' + VX.utils.esc(p.name) + '"></div><div class="form-group"><label class="form-label">प्रकार</label><select id="pm-type" class="input"><option value="Customer" ' + (p.type === 'Customer' ? 'selected' : '') + '>ग्राहक (Customer)</option><option value="Supplier" ' + (p.type === 'Supplier' ? 'selected' : '') + '>सप्लायर (Supplier)</option><option value="Both" ' + (p.type === 'Both' ? 'selected' : '') + '>दोनों (Both)</option></select></div><div class="form-group"><label class="form-label">मोबाइल नं. (WhatsApp)</label><input id="pm-phone" class="input" value="' + VX.utils.esc(p.phone) + '"></div><div class="form-group"><label class="form-label">GSTIN (यदि हो)</label><input id="pm-gstin" class="input" value="' + VX.utils.esc(p.gstin) + '"></div><div class="form-group"><label class="form-label">रूट / बीट / क्षेत्र</label><input id="pm-route" class="input" list="vx-route-list" value="' + VX.utils.esc(p.route || '') + '"><datalist id="vx-route-list">' + (f.routes || []).map(r => '<option value="' + VX.utils.esc(r) + '">').join('') + '</datalist></div><div class="form-group"><label class="form-label">राज्य (State)</label><select id="pm-state" class="input">' + stateOpts + '</select></div><div class="form-group"><label class="form-label">ओपनिंग बैलेंस (+लेना है / -देना है)</label><input id="pm-ob" type="number" step="any" class="input" value="' + (p.openingBal || 0) + '"></div><div class="form-group"><label class="form-label">क्रेडिट लिमिट (₹)</label><input id="pm-cl" type="number" step="any" class="input" value="' + (p.creditLimit || 0) + '"></div><div class="form-group"><label class="form-label">डिफ़ॉल्ट रेट लिस्ट</label><select id="pm-tier" class="input"><option value="wholesale" ' + (p.priceTier === 'wholesale' ? 'selected' : '') + '>होलसेल (Wholesale)</option><option value="retail" ' + (p.priceTier === 'retail' ? 'selected' : '') + '>रिटेल (Retail)</option><option value="mrp" ' + (p.priceTier === 'mrp' ? 'selected' : '') + '>MRP</option></select></div><div class="form-group"><label class="form-label">पता (Address)</label><input id="pm-addr" class="input" value="' + VX.utils.esc(p.address || '') + '"></div></div>',
      '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.khata.saveParty(\'' + (pid || '') + '\')">💾 सेव करें</button>');
  }
  function saveParty(pid) {
    const name = document.getElementById('pm-name').value.trim(); if (!name) { VX.utils.toast('पार्टी का नाम दर्ज करें!', 'error'); return; }
    const f = VX.db.firm(), route = document.getElementById('pm-route').value.trim();
    if (route && f.routes && !f.routes.includes(route)) f.routes.push(route);
    const obj = { id: pid || VX.utils.uid('p'), name, type: document.getElementById('pm-type').value, phone: document.getElementById('pm-phone').value.trim(), gstin: document.getElementById('pm-gstin').value.trim().toUpperCase(), route, state: document.getElementById('pm-state').value, openingBal: VX.utils.num(document.getElementById('pm-ob').value), creditLimit: VX.utils.num(document.getElementById('pm-cl').value), priceTier: document.getElementById('pm-tier').value, address: document.getElementById('pm-addr').value.trim() };
    if (pid) { const idx = f.parties.findIndex(x => x.id === pid); if (idx >= 0) f.parties[idx] = obj; VX.db.logAudit('Khata', 'Edit', 'पार्टी अपडेट: ' + name); }
    else { f.parties.push(obj); VX.db.logAudit('Khata', 'Create', 'नई पार्टी जोड़ी: ' + name); }
    VX.db.save(); VX.utils.closeModal(); VX.utils.toast('पार्टी सेव हो गई!', 'success'); renderParties(document.getElementById('page-content'));
  }
  function deleteParty(pid) {
    if (!confirm('क्या आप इस पार्टी को हटाना चाहते हैं?')) return;
    const f = VX.db.firm(), idx = f.parties.findIndex(x => x.id === pid);
    if (idx >= 0) { VX.db.logAudit('Khata', 'Delete', 'पार्टी हटाई: ' + f.parties[idx].name); f.parties.splice(idx, 1); VX.db.save(); renderParties(document.getElementById('page-content')); }
  }
  function buildLedgerEntries(pid) {
    const f = VX.db.firm(), p = f.parties.find(x => x.id === pid); if (!p) return [];
    const txns = [];
    if (VX.utils.num(p.openingBal) !== 0) txns.push({ date: '0000-00-00', displayDate: 'Opening', ref: 'OPENING', desc: 'ओपनिंग बैलेंस', dr: p.openingBal > 0 ? p.openingBal : 0, cr: p.openingBal < 0 ? Math.abs(p.openingBal) : 0 });
    f.invoices.filter(i => i.partyId === pid && ['Sale','Purchase','Sale Return','Purchase Return'].includes(i.type)).forEach(i => {
      if (i.type === 'Sale') txns.push({ date: i.date, displayDate: VX.utils.fmtDate(i.date), ref: i.docNo, desc: 'बिक्री बिल (Sale)', dr: i.grandTotal, cr: i.paidTotal });
      else if (i.type === 'Purchase') txns.push({ date: i.date, displayDate: VX.utils.fmtDate(i.date), ref: i.docNo, desc: 'खरीद बिल (Purchase)', dr: i.paidTotal, cr: i.grandTotal });
      else if (i.type === 'Sale Return') txns.push({ date: i.date, displayDate: VX.utils.fmtDate(i.date), ref: i.docNo, desc: 'सेल रिटर्न (CN)', dr: 0, cr: i.balanceDue });
      else if (i.type === 'Purchase Return') txns.push({ date: i.date, displayDate: VX.utils.fmtDate(i.date), ref: i.docNo, desc: 'खरीद रिटर्न (DN)', dr: i.balanceDue, cr: 0 });
    });
    f.payments.filter(pay => pay.partyId === pid).forEach(pay => {
      if (pay.type === 'In') txns.push({ date: pay.date, displayDate: VX.utils.fmtDate(pay.date), ref: pay.mode, desc: 'उगाही प्राप्त: ' + (pay.notes || ''), dr: 0, cr: pay.amount });
      else txns.push({ date: pay.date, displayDate: VX.utils.fmtDate(pay.date), ref: pay.mode, desc: 'भुगतान दिया: ' + (pay.notes || ''), dr: pay.amount, cr: 0 });
    });
    txns.sort((a, b) => a.date.localeCompare(b.date));
    let running = 0; txns.forEach(t => { running = Math.round((running + t.dr - t.cr) * 100) / 100; t.running = running; });
    return txns;
  }
  function viewLedger(pid) {
    const p = VX.db.firm().parties.find(x => x.id === pid); if (!p) return;
    const rows = buildLedgerEntries(pid), bal = VX.db.getPartyBalance(pid);
    VX.utils.openModal('पार्टी खाता स्टेटमेंट — ' + p.name,
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;"><div><strong>' + VX.utils.esc(p.name) + '</strong> (' + VX.utils.esc(p.phone || '-') + ') • रूट: ' + VX.utils.esc(p.route || '-') + '</div><div style="font-size:1.1rem;">नेट बैलेंस: <strong class="' + (bal >= 0 ? 'text-success' : 'text-danger') + '">' + VX.utils.fmtINR(Math.abs(bal)) + (bal >= 0 ? ' (लेना है)' : ' (देना है)') + '</strong></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>तारीख</th><th>रेफरेंस</th><th>विवरण</th><th class="text-right">नामे / Debit (₹)</th><th class="text-right">जमा / Credit (₹)</th><th class="text-right">शेष बैलेंस</th></tr></thead><tbody>' + (rows.length ? rows.map(r => '<tr><td>' + r.displayDate + '</td><td><strong>' + VX.utils.esc(r.ref) + '</strong></td><td>' + VX.utils.esc(r.desc) + '</td><td class="text-right">' + (r.dr ? VX.utils.fmtINR(r.dr) : '-') + '</td><td class="text-right text-success">' + (r.cr ? VX.utils.fmtINR(r.cr) : '-') + '</td><td class="text-right"><strong>' + VX.utils.fmtINR(Math.abs(r.running)) + ' ' + (r.running >= 0 ? 'Dr' : 'Cr') + '</strong></td></tr>').join('') : '<tr><td colspan="6" class="text-center text-muted">कोई लेनदेन नहीं।</td></tr>') + '</tbody></table></div>',
      '<button class="btn btn-whatsapp" onclick="VX.khata.sendReminder(\'' + pid + '\')">💬 WhatsApp रिमाइंडर</button><button class="btn btn-primary" onclick="VX.khata.printLedger(\'' + pid + '\')">🖨️ स्टेटमेंट प्रिंट करें</button><button class="btn btn-secondary" onclick="VX.utils.closeModal()">बंद करें</button>', true);
  }
  function printLedger(pid) {
    const f = VX.db.firm(), p = f.parties.find(x => x.id === pid); if (!p) return;
    const rows = buildLedgerEntries(pid), bal = VX.db.getPartyBalance(pid);
    VX.utils.closeModal();
    VX.utils.printHTML('<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;"><div style="font-size:18px;font-weight:900;">' + VX.utils.esc(f.name) + '</div><div>PARTY LEDGER STATEMENT (खाता विवरण) • Date: ' + VX.utils.fmtDate(VX.utils.todayISO()) + '</div></div><div style="margin:10px 0;"><b>Party:</b> ' + VX.utils.esc(p.name) + ' | <b>Mob:</b> ' + VX.utils.esc(p.phone || '-') + ' | <b>Address:</b> ' + VX.utils.esc(p.address || '-') + '</div><table class="p-table"><thead><tr><th>Date</th><th>Ref</th><th>Particulars</th><th style="text-align:right;">Debit (₹)</th><th style="text-align:right;">Credit (₹)</th><th style="text-align:right;">Balance</th></tr></thead><tbody>' + rows.map(r => '<tr><td>' + r.displayDate + '</td><td>' + VX.utils.esc(r.ref) + '</td><td>' + VX.utils.esc(r.desc) + '</td><td style="text-align:right;">' + (r.dr ? r.dr.toFixed(2) : '-') + '</td><td style="text-align:right;">' + (r.cr ? r.cr.toFixed(2) : '-') + '</td><td style="text-align:right;font-weight:bold;">' + Math.abs(r.running).toFixed(2) + (r.running >= 0 ? ' Dr' : ' Cr') + '</td></tr>').join('') + '</tbody></table><div style="margin-top:12px;text-align:right;font-size:14px;font-weight:bold;">Closing Balance: ' + VX.utils.fmtINR(Math.abs(bal)) + (bal >= 0 ? ' Receivable (लेना है)' : ' Payable (देना है)') + '</div>', 'print-a4');
  }
  function sendReminder(pid) {
    const f = VX.db.firm(), p = f.parties.find(x => x.id === pid); if (!p) return;
    const bal = VX.db.getPartyBalance(pid);
    VX.utils.openWhatsApp(p.phone, 'नमस्ते ' + p.name + ' जी,\n*' + f.name + '* की ओर से सादर सूचना:\n\nआपका कुल बकाया खाता राशि *' + VX.utils.fmtINR(Math.abs(bal)) + '* है। कृपया शीघ्र भुगतान करने की कृपा करें।' + (f.upiId ? '\n\n📲 UPI ID: ' + f.upiId : '') + '\n📞 संपर्क: ' + f.phone + '\n\nधन्यवाद 🙏');
  }
  function printBeatSheet() {
    const f = VX.db.firm();
    const list = f.parties.map(p => Object.assign({}, p, { bal: VX.db.getPartyBalance(p.id) })).filter(p => p.bal > 0 && (routeFilter === 'ALL' || p.route === routeFilter)).sort((a, b) => b.bal - a.bal);
    const total = list.reduce((s, p) => s + p.bal, 0);
    VX.utils.printHTML('<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;"><div style="font-size:18px;font-weight:900;">' + VX.utils.esc(f.name) + ' — फील्ड उगाही पर्ची (Beat Collection Sheet)</div><div>रूट / बीट: <b>' + VX.utils.esc(routeFilter === 'ALL' ? 'सभी रूट' : routeFilter) + '</b> | तारीख: <b>' + VX.utils.fmtDate(VX.utils.todayISO()) + '</b> | कुल बकाया: <b>' + VX.utils.fmtINR(total) + '</b></div></div><table class="p-table"><thead><tr><th>#</th><th>दुकान / पार्टी का नाम</th><th>रूट</th><th>मोबाइल</th><th style="text-align:right;">कुल बकाया (₹)</th><th style="width:95px;">आज जमा (₹)</th><th style="width:85px;">मोड / हस्ताक्षर</th></tr></thead><tbody>' + list.map((p, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + VX.utils.esc(p.name) + '</b></td><td>' + VX.utils.esc(p.route || '-') + '</td><td>' + VX.utils.esc(p.phone || '-') + '</td><td style="text-align:right;font-weight:bold;">' + VX.utils.fmtINR(p.bal) + '</td><td></td><td></td></tr>').join('') + '</tbody></table><div style="margin-top:20px;display:flex;justify-content:space-between;"><span>सेल्समैन हस्ताक्षर: _______________</span><span>कुल प्राप्त नकद/UPI: _______________</span></div>', 'print-a4');
  }
  function exportParties() {
    const f = VX.db.firm();
    VX.parser.exportCSV('VyaparX_Parties_' + VX.utils.todayISO() + '.csv', ['Party Name','Type','Phone No.','GSTIN','State','Route','Address','Opening Balance','Current Balance','Credit Limit'], f.parties.map(p => [p.name, p.type, p.phone, p.gstin, p.state, p.route, p.address, p.openingBal, VX.db.getPartyBalance(p.id), p.creditLimit]));
    VX.utils.toast('पार्टी लिस्ट Excel/CSV में डाउनलोड हो गई!', 'success');
  }

  function renderPayments(container) {
    const f = VX.db.firm(), today = VX.utils.todayISO();
    const todayCashIn = f.invoices.filter(i => i.type === 'Sale' && i.date === today).reduce((s, i) => s + VX.utils.num(i.paidCash), 0) + f.payments.filter(p => p.type === 'In' && p.mode === 'Cash' && p.date === today).reduce((s, p) => s + VX.utils.num(p.amount), 0);
    const todayCashOut = f.invoices.filter(i => i.type === 'Purchase' && i.date === today).reduce((s, i) => s + VX.utils.num(i.paidCash), 0) + f.payments.filter(p => p.type === 'Out' && p.mode === 'Cash' && p.date === today).reduce((s, p) => s + VX.utils.num(p.amount), 0) + f.expenses.filter(e => e.mode === 'Cash' && e.date === today).reduce((s, e) => s + VX.utils.num(e.amount), 0);
    const expectedGalla = Math.round((todayCashIn - todayCashOut) * 100) / 100;
    let bodyHTML = '';
    if (payTab === 'payments') {
      bodyHTML = '<div class="card"><div class="card-header"><h3 class="card-title">💰 उगाही (Payment In) व सप्लायर भुगतान (Payment Out)</h3><div style="display:flex;gap:8px;"><button class="btn btn-success btn-sm" onclick="VX.khata.openPaymentModal(\'In\')">+ उगाही जमा (In)</button><button class="btn btn-danger btn-sm" onclick="VX.khata.openPaymentModal(\'Out\')">- भुगतान दिया (Out)</button></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>तारीख</th><th>प्रकार</th><th>पार्टी</th><th>माध्यम</th><th>नोट्स / रेफ</th><th class="text-right">राशि</th><th></th></tr></thead><tbody>' + (f.payments.length ? f.payments.slice().reverse().map(p => '<tr><td>' + VX.utils.fmtDate(p.date) + '</td><td><span class="badge ' + (p.type === 'In' ? 'badge-success' : 'badge-danger') + '">' + (p.type === 'In' ? 'उगाही (In)' : 'भुगतान (Out)') + '</span></td><td><strong>' + VX.utils.esc(p.partyName) + '</strong></td><td>' + VX.utils.esc(p.mode) + '</td><td>' + VX.utils.esc(p.notes || p.refNo || '-') + '</td><td class="text-right ' + (p.type === 'In' ? 'text-success' : 'text-danger') + '">' + VX.utils.fmtINR(p.amount) + '</td><td><button class="btn btn-xs btn-danger" onclick="VX.khata.deletePayment(\'' + p.id + '\')">🗑️</button></td></tr>').join('') : '<tr><td colspan="7" class="text-center text-muted">कोई भुगतान रिकॉर्ड नहीं।</td></tr>') + '</tbody></table></div></div>';
    } else if (payTab === 'expenses') {
      const totExp = f.expenses.reduce((s, e) => s + VX.utils.num(e.amount), 0);
      bodyHTML = '<div class="card"><div class="card-header"><h3 class="card-title">💸 व्यापार के दैनिक खर्च (कुल: ' + VX.utils.fmtINR(totExp) + ')</h3><button class="btn btn-primary btn-sm" onclick="VX.khata.openExpenseModal()">+ नया खर्च जोड़ें</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>तारीख</th><th>कैटेगरी</th><th>माध्यम</th><th>विवरण</th><th class="text-right">राशि</th><th></th></tr></thead><tbody>' + (f.expenses.length ? f.expenses.slice().reverse().map(e => '<tr><td>' + VX.utils.fmtDate(e.date) + '</td><td><span class="badge badge-warning">' + VX.utils.esc(e.category) + '</span></td><td>' + VX.utils.esc(e.mode) + '</td><td>' + VX.utils.esc(e.notes || '-') + '</td><td class="text-right text-danger">' + VX.utils.fmtINR(e.amount) + '</td><td><button class="btn btn-xs btn-danger" onclick="VX.khata.deleteExpense(\'' + e.id + '\')">🗑️</button></td></tr>').join('') : '<tr><td colspan="6" class="text-center text-muted">कोई खर्च दर्ज नहीं।</td></tr>') + '</tbody></table></div></div>';
    } else if (payTab === 'galla') {
      const notes = [500, 200, 100, 50, 20, 10, 5, 2, 1];
      bodyHTML = '<div class="grid grid-2"><div class="card"><h3 class="card-title" style="margin-bottom:12px;">🧮 दैनिक गल्ला मिलान कैलकुलेटर (नोट गिनती)</h3><div class="form-group"><label class="form-label">सुबह का ओपनिंग गल्ला (Opening Cash ₹)</label><input id="gl-open" type="number" class="input" value="0" oninput="VX.khata.calcGalla(' + expectedGalla + ')"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>नोट / सिक्का</th><th>संख्या (Count)</th><th class="text-right">राशि (₹)</th></tr></thead><tbody>' + notes.map(n => '<tr><td><strong>₹' + n + '</strong></td><td><input id="gl-n-' + n + '" type="number" min="0" value="0" class="input input-sm" style="width:100px;" oninput="VX.khata.calcGalla(' + expectedGalla + ')"></td><td class="text-right" id="gl-t-' + n + '">₹0.00</td></tr>').join('') + '</tbody></table></div></div><div class="card"><h3 class="card-title" style="margin-bottom:12px;">📊 आज का गल्ला सारांश (' + VX.utils.fmtDate(today) + ')</h3><div style="display:flex;flex-direction:column;gap:10px;font-size:0.95rem;"><div style="display:flex;justify-content:space-between;"><span>आज नकद आवक (Cash In):</span><strong class="text-success">' + VX.utils.fmtINR(todayCashIn) + '</strong></div><div style="display:flex;justify-content:space-between;"><span>आज नकद जावक (खरीद/खर्च):</span><strong class="text-danger">' + VX.utils.fmtINR(todayCashOut) + '</strong></div><div style="display:flex;justify-content:space-between;"><span>सिस्टम अनुसार होना चाहिए:</span><strong id="gl-expected">' + VX.utils.fmtINR(expectedGalla) + '</strong></div><div style="display:flex;justify-content:space-between;font-size:1.2rem;"><span>गल्ले में गिना हुआ कैश:</span><strong id="gl-counted" style="color:var(--primary);">₹0.00</strong></div><div style="display:flex;justify-content:space-between;font-size:1.1rem;padding:10px;border-radius:10px;background:var(--surface-2);"><span>अंतर (Surplus / Short):</span><strong id="gl-diff">' + VX.utils.fmtINR(-expectedGalla) + '</strong></div></div><button class="btn btn-primary" style="width:100%;margin-top:16px;" onclick="VX.khata.saveGallaLog(' + expectedGalla + ')">💾 आज का गल्ला क्लोज़िंग सेव करें</button><h4 style="margin-top:20px;margin-bottom:8px;">पिछले गल्ला क्लोज़िंग रिकॉर्ड</h4><div class="table-wrap"><table class="data-table"><thead><tr><th>तारीख</th><th class="text-right">अपेक्षित</th><th class="text-right">गिना गया</th><th class="text-right">अंतर</th></tr></thead><tbody>' + ((f.gallaLogs && f.gallaLogs.length) ? f.gallaLogs.slice().reverse().slice(0, 6).map(g => '<tr><td>' + VX.utils.fmtDate(g.date) + '</td><td class="text-right">' + VX.utils.fmtINR(g.expected) + '</td><td class="text-right">' + VX.utils.fmtINR(g.counted) + '</td><td class="text-right ' + (g.diff === 0 ? 'text-success' : 'text-danger') + '">' + VX.utils.fmtINR(g.diff, true) + '</td></tr>').join('') : '<tr><td colspan="4" class="text-center text-muted">अभी कोई क्लोज़िंग सेव नहीं।</td></tr>') + '</tbody></table></div></div></div>';
    }
    container.innerHTML = '<div class="tabs"><button class="tab-btn ' + (payTab === 'payments' ? 'active' : '') + '" onclick="VX.khata.setPayTab(\'payments\')">💰 उगाही व भुगतान</button><button class="tab-btn ' + (payTab === 'expenses' ? 'active' : '') + '" onclick="VX.khata.setPayTab(\'expenses\')">💸 दैनिक खर्च</button><button class="tab-btn ' + (payTab === 'galla' ? 'active' : '') + '" onclick="VX.khata.setPayTab(\'galla\')">🧮 दैनिक गल्ला मिलान</button></div>' + bodyHTML;
  }
  function setPayTab(t) { payTab = t; renderPayments(document.getElementById('page-content')); }
  function openPaymentModal(type, prePartyId) {
    const f = VX.db.firm();
    const pOpts = f.parties.map(p => '<option value="' + p.id + '" ' + (prePartyId === p.id ? 'selected' : '') + '>' + VX.utils.esc(p.name) + ' (बकाया: ' + VX.utils.fmtINR(VX.db.getPartyBalance(p.id)) + ')</option>').join('');
    const sOpts = '<option value="">-- सीधे दुकान पर --</option>' + (f.staff || []).map(s => '<option value="' + s.id + '">' + VX.utils.esc(s.name) + '</option>').join('');
    VX.utils.openModal(type === 'In' ? 'उगाही जमा करें (Payment In)' : 'भुगतान दर्ज करें (Payment Out)',
      '<div class="grid grid-2"><div class="form-group"><label class="form-label">पार्टी चुनें *</label><select id="py-party" class="input">' + pOpts + '</select></div><div class="form-group"><label class="form-label">राशि (₹) *</label><input id="py-amt" type="number" step="any" class="input" placeholder="0.00"></div><div class="form-group"><label class="form-label">तारीख</label><input id="py-date" type="date" class="input" value="' + VX.utils.todayISO() + '"></div><div class="form-group"><label class="form-label">माध्यम (Mode)</label><select id="py-mode" class="input"><option>Cash</option><option>UPI</option><option>Bank</option><option>Cheque</option></select></div><div class="form-group"><label class="form-label">किस सेल्समैन ने वसूला?</label><select id="py-staff" class="input">' + sOpts + '</select></div><div class="form-group"><label class="form-label">नोट्स / UPI Ref</label><input id="py-note" class="input" placeholder="जैसे: बीट उगाही"></div></div>',
      '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-success" onclick="VX.khata.savePayment(\'' + type + '\')">💾 सेव करें</button>');
  }
  function savePayment(type) {
    const pid = document.getElementById('py-party').value, amt = VX.utils.num(document.getElementById('py-amt').value);
    if (!pid || amt <= 0) { VX.utils.toast('कृपया पार्टी और सही राशि दर्ज करें!', 'error'); return; }
    const f = VX.db.firm(), p = f.parties.find(x => x.id === pid), staffId = document.getElementById('py-staff').value, mode = document.getElementById('py-mode').value;
    f.payments.push({ id: VX.utils.uid('pay'), type, date: document.getElementById('py-date').value || VX.utils.todayISO(), partyId: pid, partyName: p ? p.name : '', amount: amt, mode, salesmanId: staffId, notes: document.getElementById('py-note').value.trim() });
    if (type === 'In' && staffId && mode === 'Cash') { const st = (f.staff || []).find(s => s.id === staffId); if (st) st.cashInHand = Math.round((VX.utils.num(st.cashInHand) + amt) * 100) / 100; }
    VX.db.logAudit('Payment', type, (p ? p.name : '') + ': ' + VX.utils.fmtINR(amt) + ' (' + mode + ')');
    VX.db.save(); VX.utils.closeModal(); VX.utils.toast('लेनदेन दर्ज हो गया!', 'success'); VX.app.renderCurrent();
  }
  function deletePayment(id) { if (!confirm('क्या आप इस पेमेंट एंट्री को हटाना चाहते हैं?')) return; const f = VX.db.firm(), idx = f.payments.findIndex(x => x.id === id); if (idx >= 0) { f.payments.splice(idx, 1); VX.db.save(); renderPayments(document.getElementById('page-content')); } }
  function openExpenseModal() {
    VX.utils.openModal('नया व्यापार खर्च दर्ज करें', '<div class="grid grid-2"><div class="form-group"><label class="form-label">खर्च कैटेगरी</label><select id="ex-cat" class="input"><option>डीज़ल / किराया (Transport)</option><option>दुकान किराया / बिजली</option><option>स्टाफ वेतन / बोनस</option><option>चाय-पानी / ऑफिस खर्च</option><option>पैकिंग / प्रिंटिंग</option><option>मरम्मत / रखरखाव</option><option>अन्य खर्च</option></select></div><div class="form-group"><label class="form-label">राशि (₹) *</label><input id="ex-amt" type="number" step="any" class="input"></div><div class="form-group"><label class="form-label">तारीख</label><input id="ex-date" type="date" class="input" value="' + VX.utils.todayISO() + '"></div><div class="form-group"><label class="form-label">माध्यम</label><select id="ex-mode" class="input"><option>Cash</option><option>UPI</option><option>Bank</option></select></div></div><div class="form-group"><label class="form-label">विवरण / नोट</label><input id="ex-note" class="input" placeholder="खर्च का विवरण लिखें..."></div>', '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.khata.saveExpense()">💾 सेव करें</button>');
  }
  function saveExpense() {
    const amt = VX.utils.num(document.getElementById('ex-amt').value); if (amt <= 0) { VX.utils.toast('सही राशि दर्ज करें!', 'error'); return; }
    const f = VX.db.firm(), cat = document.getElementById('ex-cat').value;
    f.expenses.push({ id: VX.utils.uid('exp'), date: document.getElementById('ex-date').value || VX.utils.todayISO(), category: cat, amount: amt, mode: document.getElementById('ex-mode').value, notes: document.getElementById('ex-note').value.trim() });
    VX.db.logAudit('Expense', 'Create', cat + ': ' + VX.utils.fmtINR(amt)); VX.db.save(); VX.utils.closeModal(); VX.utils.toast('खर्च दर्ज हो गया!', 'success'); VX.app.renderCurrent();
  }
  function deleteExpense(id) { if (!confirm('क्या आप इस खर्च को हटाना चाहते हैं?')) return; const f = VX.db.firm(), idx = f.expenses.findIndex(x => x.id === id); if (idx >= 0) { f.expenses.splice(idx, 1); VX.db.save(); renderPayments(document.getElementById('page-content')); } }
  function calcGalla(baseNet) {
    const open = VX.utils.num(document.getElementById('gl-open').value), notes = [500, 200, 100, 50, 20, 10, 5, 2, 1];
    let counted = 0;
    notes.forEach(n => { const val = VX.utils.num(document.getElementById('gl-n-' + n).value) * n; counted += val; const cell = document.getElementById('gl-t-' + n); if (cell) cell.textContent = VX.utils.fmtINR(val); });
    const expTotal = Math.round((open + baseNet) * 100) / 100, diff = Math.round((counted - expTotal) * 100) / 100;
    document.getElementById('gl-expected').textContent = VX.utils.fmtINR(expTotal);
    document.getElementById('gl-counted').textContent = VX.utils.fmtINR(counted);
    const diffEl = document.getElementById('gl-diff');
    diffEl.textContent = VX.utils.fmtINR(diff, true) + (diff === 0 ? ' ✅ सटीक मिलान' : (diff > 0 ? ' (ज्यादा)' : ' (कम)'));
    diffEl.className = diff === 0 ? 'text-success' : 'text-danger';
    return { expected: expTotal, counted, diff };
  }
  function saveGallaLog(baseNet) {
    const res = calcGalla(baseNet), f = VX.db.firm();
    f.gallaLogs = f.gallaLogs || []; f.gallaLogs.push({ id: VX.utils.uid('gl'), date: VX.utils.todayISO(), expected: res.expected, counted: res.counted, diff: res.diff });
    VX.db.logAudit('Galla', 'Close', 'गल्ला मिलान सेव: गिना ' + VX.utils.fmtINR(res.counted)); VX.db.save();
    VX.utils.toast('आज का गल्ला मिलान सेव हो गया!', 'success'); renderPayments(document.getElementById('page-content'));
  }
  return { renderParties, setPartyFilter, openPartyModal, saveParty, deleteParty, viewLedger, printLedger, sendReminder, printBeatSheet, exportParties, renderPayments, setPayTab, openPaymentModal, savePayment, deletePayment, openExpenseModal, saveExpense, deleteExpense, calcGalla, saveGallaLog };
})();
