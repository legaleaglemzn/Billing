window.VX = window.VX || {};

VX.importer = (function() {
  let sourceApp = 'Vyapar', targetEntity = 'parties', parsed = null, mapping = {}, dupMode = 'update', lastSnapshot = null;

  const SCHEMAS = {
    parties: [
      { key: 'name', label: 'पार्टी का नाम *', aliases: ['party name','name','customer name','ledger name','account name','पार्टी','name of party'] },
      { key: 'phone', label: 'मोबाइल नं.', aliases: ['phone no.','phone','mobile','contact','phone number','mobile no','tel'] },
      { key: 'gstin', label: 'GSTIN', aliases: ['gstin','gst no','gst number','gstin/uin'] },
      { key: 'state', label: 'राज्य (State)', aliases: ['state','place of supply'] },
      { key: 'route', label: 'रूट / बीट', aliases: ['route','beat','area','city','group','category'] },
      { key: 'address', label: 'पता (Address)', aliases: ['address','billing address','shipping address'] },
      { key: 'openingBal', label: 'ओपनिंग / मौजूदा बैलेंस', aliases: ['opening balance','receivable balance','balance','closing balance','current balance','to receive'] },
      { key: 'payableBal', label: 'देना है बैलेंस (यदि अलग कॉलम)', aliases: ['payable balance','to pay'] },
      { key: 'creditLimit', label: 'क्रेडिट लिमिट', aliases: ['credit limit','limit'] },
      { key: 'type', label: 'प्रकार (Customer/Supplier)', aliases: ['type','party type'] }
    ],
    items: [
      { key: 'name', label: 'आइटम का नाम *', aliases: ['item name','name','product name','description','particulars'] },
      { key: 'code', label: 'कोड / बारकोड', aliases: ['item code','code','barcode','sku'] },
      { key: 'hsn', label: 'HSN कोड', aliases: ['hsn','hsn/sac','hsn code'] },
      { key: 'category', label: 'कैटेगरी', aliases: ['category','item category','group'] },
      { key: 'unit', label: 'मुख्य यूनिट', aliases: ['base unit','unit','primary unit','uom'] },
      { key: 'secUnit', label: 'छोटी यूनिट', aliases: ['secondary unit','sec unit','sub unit'] },
      { key: 'convRate', label: 'कन्वर्ज़न रेट', aliases: ['conversion rate','conv','pack size'] },
      { key: 'mrp', label: 'MRP', aliases: ['mrp'] },
      { key: 'salePrice', label: 'सेल रेट', aliases: ['sale price','selling price','rate','retail price','sales price'] },
      { key: 'wholesalePrice', label: 'होलसेल रेट', aliases: ['wholesale price','wholesale','dealer rate'] },
      { key: 'purchasePrice', label: 'खरीद रेट', aliases: ['purchase price','cost price','buy price','pur rate'] },
      { key: 'taxRate', label: 'GST %', aliases: ['tax rate','gst','gst %','tax','tax %'] },
      { key: 'stock', label: 'स्टॉक मात्रा', aliases: ['opening stock qty','stock qty','stock','current stock','closing stock','qty','quantity'] },
      { key: 'minStock', label: 'मिनिमम स्टॉक', aliases: ['min stock','minimum stock','reorder level'] },
      { key: 'batchNo', label: 'बैच नं.', aliases: ['batch no','batch','lot'] },
      { key: 'expiry', label: 'एक्सपायरी डेट', aliases: ['expiry date','expiry','exp date'] },
      { key: 'godown', label: 'गोदाम', aliases: ['godown','location','warehouse'] }
    ],
    invoices: [
      { key: 'date', label: 'तारीख (Date) *', aliases: ['date','invoice date','bill date','txn date'] },
      { key: 'docNo', label: 'बिल नंबर *', aliases: ['invoice no.','invoice no','ref no.','ref no','bill no','voucher no'] },
      { key: 'partyName', label: 'पार्टी का नाम *', aliases: ['party name','customer name','name','particulars'] },
      { key: 'type', label: 'प्रकार (Sale/Purchase)', aliases: ['transaction type','type','voucher type','txn type'] },
      { key: 'grandTotal', label: 'कुल बिल राशि *', aliases: ['total amount','total','amount','grand total','invoice amount','bill amount'] },
      { key: 'paidTotal', label: 'प्राप्त / भुगतान राशि', aliases: ['received','paid','received/paid','paid amount'] },
      { key: 'balanceDue', label: 'बाकी उधार (Balance)', aliases: ['balance due','balance','due','pending'] },
      { key: 'paymentMode', label: 'भुगतान माध्यम', aliases: ['payment type','payment mode','mode'] },
      { key: 'notes', label: 'नोट्स / विवरण', aliases: ['notes','description','remarks','narration'] }
    ],
    staff: [
      { key: 'name', label: 'स्टाफ का नाम *', aliases: ['name','staff name','employee name'] },
      { key: 'role', label: 'पद', aliases: ['role','designation','post'] },
      { key: 'phone', label: 'मोबाइल नं.', aliases: ['phone','mobile','contact'] },
      { key: 'salaryType', label: 'वेतन प्रकार (Monthly/Daily)', aliases: ['salary type','type'] },
      { key: 'baseSalary', label: 'बेस सैलरी', aliases: ['salary','base salary','wage'] },
      { key: 'commissionPct', label: 'कमीशन %', aliases: ['commission','commission %'] }
    ]
  };

  function autoMap(headers) {
    mapping = {};
    const fields = SCHEMAS[targetEntity], norm = headers.map(h => String(h || '').trim().toLowerCase());
    fields.forEach(f => {
      let idx = norm.findIndex(h => f.aliases.includes(h));
      if (idx < 0) idx = norm.findIndex(h => f.aliases.some(a => h.includes(a)));
      mapping[f.key] = idx >= 0 ? idx : -1;
    });
  }
  function excelDateToISO(val) {
    if (!val) return VX.utils.todayISO();
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    const n = Number(s);
    if (!isNaN(n) && n > 30000 && n < 60000) return new Date((n - 25569) * 86400000).toISOString().slice(0, 10);
    return VX.utils.todayISO();
  }
  function render(container) {
    const apps = ['Vyapar', 'Khatabook', 'Marg ERP', 'Dua Software', 'Tally / Busy', 'Excel / CSV'];
    const entities = [
      { id: 'parties', label: '1️⃣ पार्टियाँ व उधार बैलेंस (Clients)' },
      { id: 'items', label: '2️⃣ स्टॉक, आइटम व बैच (Items)' },
      { id: 'invoices', label: '3️⃣ पुराने सेल / खरीद बिल (Sales/Purchase)' },
      { id: 'staff', label: '4️⃣ स्टाफ लिस्ट (Staff)' }
    ];
    let mapperHTML = '';
    if (parsed && parsed.rows && parsed.rows.length > 0) {
      const headers = parsed.rows[0], previewRows = parsed.rows.slice(1, 6), sheetNames = Object.keys(parsed.sheets || {}), fields = SCHEMAS[targetEntity];
      mapperHTML = '<div class="card" style="border-color:var(--primary);"><div class="card-header"><div><h3 class="card-title">✅ फाइल लोड हो गई — ऑटो कॉलम मैपिंग जाँचें (' + Math.max(0, parsed.rows.length - 1) + ' रिकॉर्ड मिले)</h3></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' + (sheetNames.length > 1 ? '<select class="input input-sm" style="width:170px;" onchange="VX.importer.switchSheet(this.value)">' + sheetNames.map(s => '<option value="' + VX.utils.esc(s) + '" ' + (parsed.activeSheet === s ? 'selected' : '') + '>शीट: ' + VX.utils.esc(s) + '</option>').join('') + '</select>' : '') + '<select class="input input-sm" style="width:200px;" onchange="VX.importer.setDupMode(this.value)"><option value="update" ' + (dupMode === 'update' ? 'selected' : '') + '>डुप्लीकेट मिले तो अपडेट करें</option><option value="skip" ' + (dupMode === 'skip' ? 'selected' : '') + '>डुप्लीकेट को छोड़ दें (Skip)</option></select></div></div><div class="grid grid-4" style="margin-bottom:14px;">' + fields.map(f => '<div class="form-group" style="margin-bottom:4px;"><label class="form-label">' + f.label + '</label><select class="input input-sm" onchange="VX.importer.setMap(\'' + f.key + '\',this.value)"><option value="-1">-- छोड़ दें --</option>' + headers.map((h, i) => '<option value="' + i + '" ' + (mapping[f.key] === i ? 'selected' : '') + '>' + VX.utils.esc(h || ('Col ' + (i + 1))) + '</option>').join('') + '</select></div>').join('') + '</div><div style="font-weight:700;margin-bottom:6px;">प्रीव्यू (पहले 5 रिकॉर्ड):</div><div class="table-wrap" style="margin-bottom:14px;"><table class="data-table"><thead><tr>' + headers.slice(0, 8).map(h => '<th>' + VX.utils.esc(h) + '</th>').join('') + '</tr></thead><tbody>' + previewRows.map(r => '<tr>' + headers.slice(0, 8).map((_, i) => '<td>' + VX.utils.esc(r[i] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><div style="display:flex;gap:10px;justify-content:flex-end;"><button class="btn btn-secondary" onclick="VX.importer.clearParsed()">रद्द करें</button><button class="btn btn-success" onclick="VX.importer.executeImport()">🚀 ' + Math.max(0, parsed.rows.length - 1) + ' रिकॉर्ड अभी इम्पोर्ट करें</button></div></div>';
    }
    container.innerHTML =
      '<div class="card"><div class="card-header"><div><h3 class="card-title">🔄 यूनिवर्सल डेटा ट्रांसफर हब (100% ऑफलाइन .XLSX / .CSV / .JSON)</h3><div class="text-muted" style="font-size:0.82rem;">Vyapar App, Khatabook, Marg ERP, Dua Software या Tally से अपने सारे क्लाइंट, स्टॉक और पुराने बिल 2 मिनट में यहाँ लाएँ!</div></div>' + (lastSnapshot ? '<button class="btn btn-danger btn-sm" onclick="VX.importer.undoLastImport()">↩️ पिछला इम्पोर्ट वापस लें (Undo)</button>' : '') + '</div>' +
      '<div class="form-group"><label class="form-label">स्टेप 1: अपना पुराना सॉफ्टवेयर चुनें</label><div style="display:flex;gap:8px;flex-wrap:wrap;">' + apps.map(a => '<button class="btn btn-sm ' + (sourceApp === a ? 'btn-primary' : 'btn-secondary') + '" onclick="VX.importer.setSource(\'' + a + '\')">' + a + '</button>').join('') + '</div></div>' +
      '<div class="form-group"><label class="form-label">स्टेप 2: कौन-सा डेटा इम्पोर्ट करना है?</label><div style="display:flex;gap:8px;flex-wrap:wrap;">' + entities.map(e => '<button class="btn btn-sm ' + (targetEntity === e.id ? 'btn-primary' : 'btn-secondary') + '" onclick="VX.importer.setEntity(\'' + e.id + '\')">' + e.label + '</button>').join('') + '</div></div>' +
      '<div class="dropzone" onclick="document.getElementById(\'vx-imp-file\').click()"><input id="vx-imp-file" type="file" accept=".xlsx,.csv,.tsv,.txt,.json" style="display:none;" onchange="VX.importer.handleFile(this.files[0])"><div style="font-size:2rem;margin-bottom:6px;">📂</div><div style="font-weight:800;font-size:1rem;">' + VX.utils.esc(sourceApp) + ' से एक्सपोर्ट की गई Excel (.xlsx) या CSV फाइल चुनें</div><div class="text-muted" style="font-size:0.82rem;margin-top:4px;">100% सुरक्षित व ऑफलाइन — आपकी फाइल किसी सर्वर पर अपलोड नहीं होती।</div></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center;"><span class="text-muted" style="font-size:0.82rem;">सैंपल फॉर्मेट डाउनलोड करें:</span><button class="btn btn-xs btn-secondary" onclick="VX.importer.downloadSample(\'parties\')">📥 Vyapar पार्टियाँ CSV</button><button class="btn btn-xs btn-secondary" onclick="VX.importer.downloadSample(\'items\')">📥 Vyapar स्टॉक CSV</button><button class="btn btn-xs btn-secondary" onclick="VX.importer.downloadSample(\'invoices\')">📥 Vyapar सेल बिल CSV</button></div></div>' +
      mapperHTML +
      '<div class="card"><h3 class="card-title" style="margin-bottom:10px;">📖 Vyapar App से 100% सटीक डेटा ट्रांसफर करने के 3 आसान स्टेप</h3><div class="grid grid-3"><div style="padding:14px;background:var(--surface-2);border-radius:11px;"><strong>1. पार्टियाँ (Clients & Udhaar)</strong><p style="font-size:0.83rem;margin:6px 0 0;color:var(--text-muted);">Vyapar App → <b>Reports</b> → <b>Party Report</b> → <b>All Parties</b> → ऊपर दाएँ <b>Excel (.xlsx)</b> सेव करें और यहाँ "1️⃣ पार्टियाँ" में इम्पोर्ट करें।</p></div><div style="padding:14px;background:var(--surface-2);border-radius:11px;"><strong>2. स्टॉक व आइटम्स (Inventory)</strong><p style="font-size:0.83rem;margin:6px 0 0;color:var(--text-muted);">Vyapar App → <b>Items</b> (या Reports → Stock Summary) → <b>Export Items to Excel (.xlsx)</b> करें और यहाँ "2️⃣ स्टॉक" में डालें।</p></div><div style="padding:14px;background:var(--surface-2);border-radius:11px;"><strong>3. सारे पुराने सेल व खरीद बिल</strong><p style="font-size:0.83rem;margin:6px 0 0;color:var(--text-muted);">Vyapar App → <b>Reports</b> → <b>Sale Report / All Transactions</b> → "All Time" चुनें → <b>Excel (.xlsx)</b> सेव करें और यहाँ "3️⃣ पुराने बिल" में डालें!</p></div></div></div>';
  }
  function setSource(s) { sourceApp = s; render(document.getElementById('page-content')); }
  function setEntity(e) { targetEntity = e; if (parsed && parsed.rows && parsed.rows.length) autoMap(parsed.rows[0]); render(document.getElementById('page-content')); }
  function setDupMode(m) { dupMode = m; }
  function setMap(k, v) { mapping[k] = parseInt(v, 10); }
  function clearParsed() { parsed = null; render(document.getElementById('page-content')); }
  function switchSheet(name) {
    if (!parsed || !parsed.sheets[name]) return;
    parsed.activeSheet = name; parsed.rows = parsed.sheets[name];
    const ln = name.toLowerCase();
    if (ln.includes('item') || ln.includes('stock')) targetEntity = 'items';
    else if (ln.includes('sale') || ln.includes('inv') || ln.includes('txn')) targetEntity = 'invoices';
    else if (ln.includes('part') || ln.includes('client')) targetEntity = 'parties';
    if (parsed.rows.length) autoMap(parsed.rows[0]);
    render(document.getElementById('page-content'));
  }
  async function handleFile(file) {
    if (!file) return;
    try {
      parsed = await VX.parser.readFile(file);
      if (!parsed.rows || parsed.rows.length < 2) { VX.utils.toast('फाइल में पर्याप्त डेटा नहीं मिला!', 'error'); parsed = null; return; }
      autoMap(parsed.rows[0]); VX.utils.toast(file.name + ' सफलतापूर्वक पढ़ी गई!', 'success'); render(document.getElementById('page-content'));
    } catch (e) { VX.utils.toast('फाइल पढ़ने में त्रुटि: ' + e.message, 'error'); }
  }
  function executeImport() {
    if (!parsed || !parsed.rows || parsed.rows.length < 2) return;
    const f = VX.db.firm(); lastSnapshot = JSON.stringify(f);
    const dataRows = parsed.rows.slice(1);
    const get = (row, key) => { const idx = mapping[key]; return (idx != null && idx >= 0 && idx < row.length) ? String(row[idx] || '').trim() : ''; };
    let added = 0, updated = 0, skipped = 0;
    if (targetEntity === 'parties') {
      dataRows.forEach(r => {
        const name = get(r, 'name'); if (!name) { skipped++; return; }
        let ob = VX.utils.num(get(r, 'openingBal')); const payB = VX.utils.num(get(r, 'payableBal')); if (payB > 0 && ob === 0) ob = -payB;
        const existing = f.parties.find(p => p.name.toLowerCase() === name.toLowerCase());
        const obj = { id: existing ? existing.id : VX.utils.uid('p'), name, type: get(r, 'type') || (ob < 0 ? 'Supplier' : 'Customer'), phone: get(r, 'phone'), gstin: get(r, 'gstin').toUpperCase(), state: get(r, 'state') || f.state, route: get(r, 'route'), address: get(r, 'address'), openingBal: ob, creditLimit: VX.utils.num(get(r, 'creditLimit')), priceTier: 'wholesale' };
        if (existing) { if (dupMode === 'skip') { skipped++; return; } Object.assign(existing, obj); updated++; } else { f.parties.push(obj); added++; }
      });
    } else if (targetEntity === 'items') {
      dataRows.forEach(r => {
        const name = get(r, 'name'); if (!name) { skipped++; return; }
        const code = get(r, 'code'), existing = f.items.find(it => (code && it.code && it.code.toLowerCase() === code.toLowerCase()) || it.name.toLowerCase() === name.toLowerCase()), saleP = VX.utils.num(get(r, 'salePrice'));
        const obj = { id: existing ? existing.id : VX.utils.uid('it'), name, code: code || ('IMP' + (f.items.length + 1)), hsn: get(r, 'hsn'), category: get(r, 'category') || 'General', unit: get(r, 'unit') || 'Pcs', secUnit: get(r, 'secUnit') || get(r, 'unit') || 'Pcs', convRate: Math.max(1, VX.utils.num(get(r, 'convRate'))), mrp: VX.utils.num(get(r, 'mrp')) || saleP, salePrice: saleP, wholesalePrice: VX.utils.num(get(r, 'wholesalePrice')) || saleP, purchasePrice: VX.utils.num(get(r, 'purchasePrice')), taxRate: VX.utils.num(get(r, 'taxRate')), stock: VX.utils.num(get(r, 'stock')), minStock: VX.utils.num(get(r, 'minStock')) || 5, batchNo: get(r, 'batchNo'), expiry: get(r, 'expiry') ? excelDateToISO(get(r, 'expiry')) : '', godown: get(r, 'godown') || 'Main Godown' };
        if (existing) { if (dupMode === 'skip') { skipped++; return; } Object.assign(existing, obj); updated++; } else { f.items.push(obj); added++; }
      });
    } else if (targetEntity === 'invoices') {
      dataRows.forEach(r => {
        const docNo = get(r, 'docNo'), partyName = get(r, 'partyName'), grandTotal = VX.utils.num(get(r, 'grandTotal'));
        if (!partyName && grandTotal <= 0) { skipped++; return; }
        const rawType = (get(r, 'type') || 'Sale').toLowerCase();
        let type = 'Sale';
        if (rawType.includes('purchase return') || rawType.includes('debit')) type = 'Purchase Return';
        else if (rawType.includes('purchase')) type = 'Purchase';
        else if (rawType.includes('sale return') || rawType.includes('credit')) type = 'Sale Return';
        else if (rawType.includes('estimate') || rawType.includes('quot')) type = 'Estimate';
        else if (rawType.includes('challan')) type = 'Challan';
        let party = f.parties.find(p => p.name.toLowerCase() === partyName.toLowerCase());
        if (!party && partyName) { party = { id: VX.utils.uid('p'), name: partyName, type: type.includes('Purchase') ? 'Supplier' : 'Customer', phone: '', gstin: '', state: f.state, route: '', address: '', openingBal: 0, creditLimit: 0, priceTier: 'wholesale' }; f.parties.push(party); }
        const paid = VX.utils.num(get(r, 'paidTotal')), balRaw = get(r, 'balanceDue');
        const balanceDue = balRaw !== '' ? VX.utils.num(balRaw) : Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
        const mode = get(r, 'paymentMode') || 'Cash', existing = docNo ? f.invoices.find(i => i.docNo === docNo && i.type === type) : null;
        const invObj = { id: existing ? existing.id : VX.utils.uid('inv'), type, docNo: docNo || VX.db.nextDocNo(type), date: excelDateToISO(get(r, 'date')), dueDate: excelDateToISO(get(r, 'date')), partyId: party ? party.id : '', partyName: partyName || 'Imported Party', partyPhone: party ? party.phone : '', partyGstin: party ? party.gstin : '', partyState: f.state, route: party ? party.route : '', isGst: true, interState: false, items: [{ itemId: '', name: 'Imported Bill Summary (' + sourceApp + ')', hsn: '', unit: 'Lot', qty: 1, freeQty: 0, rate: grandTotal, purchasePrice: 0, discPct: 0, taxRate: 0, taxable: grandTotal, taxAmt: 0, total: grandTotal }], subTotal: grandTotal, totalTax: 0, cgst: 0, sgst: 0, igst: 0, billDiscount: 0, otherCharges: 0, roundOff: 0, grandTotal, paidCash: mode.toLowerCase().includes('cash') ? paid : 0, paidUpi: mode.toLowerCase().includes('upi') ? paid : 0, paidBank: (!mode.toLowerCase().includes('cash') && !mode.toLowerCase().includes('upi')) ? paid : 0, paidTotal: paid, balanceDue, paymentMode: mode, notes: get(r, 'notes') || ('Imported from ' + sourceApp), customValues: {} };
        if (existing) { if (dupMode === 'skip') { skipped++; return; } Object.assign(existing, invObj); updated++; } else { f.invoices.push(invObj); added++; }
      });
    } else if (targetEntity === 'staff') {
      f.staff = f.staff || [];
      dataRows.forEach(r => {
        const name = get(r, 'name'); if (!name) { skipped++; return; }
        const existing = f.staff.find(s => s.name.toLowerCase() === name.toLowerCase());
        const obj = { id: existing ? existing.id : VX.utils.uid('st'), name, role: get(r, 'role') || 'Staff', phone: get(r, 'phone'), salaryType: get(r, 'salaryType') === 'Daily' ? 'Daily' : 'Monthly', baseSalary: VX.utils.num(get(r, 'baseSalary')), commissionPct: VX.utils.num(get(r, 'commissionPct')), joinDate: VX.utils.todayISO(), advanceBal: 0, cashInHand: 0, upi: '', active: true };
        if (existing) { if (dupMode === 'skip') { skipped++; return; } Object.assign(existing, obj); updated++; } else { f.staff.push(obj); added++; }
      });
    }
    VX.db.logAudit('Import', sourceApp, targetEntity + ' इम्पोर्ट: +' + added + ' नए, ' + updated + ' अपडेट, ' + skipped + ' छोड़े गए।');
    VX.db.save(); parsed = null; VX.utils.toast('सफलतापूर्वक इम्पोर्ट हुआ! नए: ' + added + ', अपडेट: ' + updated + ', छोड़े: ' + skipped, 'success'); render(document.getElementById('page-content'));
  }
  function undoLastImport() {
    if (!lastSnapshot || !confirm('क्या आप पिछले इम्पोर्ट से पहले वाली स्थिति वापस लाना चाहते हैं?')) return;
    const restoredFirm = JSON.parse(lastSnapshot), idx = VX.db.state.firms.findIndex(f => f.id === restoredFirm.id);
    if (idx >= 0) VX.db.state.firms[idx] = restoredFirm;
    lastSnapshot = null; VX.db.save(); VX.utils.toast('पिछला इम्पोर्ट सफलतापूर्वक वापस (Undo) ले लिया गया!', 'warning'); render(document.getElementById('page-content'));
  }
  function downloadSample(type) {
    if (type === 'parties') VX.parser.exportCSV('Vyapar_Parties_Sample.csv', ['Party Name','Phone No.','GSTIN','State','Route','Address','Opening Balance','Credit Limit'], [['Mahadev Kirana Store','9897100200','09AABCM1234F1Z2','09-Uttar Pradesh','जानसठ','Main Market Jansath','12500','50000'], ['Saini Wholesalers','9837200300','','09-Uttar Pradesh','मीरापुर','Bus Stand Mirapur','6800','30000']]);
    else if (type === 'items') VX.parser.exportCSV('Vyapar_Items_Sample.csv', ['Item Name','Item Code','HSN','Category','Base Unit','Secondary Unit','Conversion Rate','MRP','Sale Price','Wholesale Price','Purchase Price','Tax Rate','Opening Stock Qty','Min Stock','Batch No','Expiry Date','Godown'], [['Fresh Glow Soap 100g (Box 24)','FGS100','3401','Bathing Soap','Box','Pcs','24','720','560','520','435','18','50','10','B2611','2027-11-30','Main Godown']]);
    else if (type === 'invoices') VX.parser.exportCSV('Vyapar_Sales_Sample.csv', ['Date','Invoice No.','Party Name','Transaction Type','Total Amount','Received','Balance Due','Payment Type','Notes'], [['2026-12-08','INV-VY-101','Mahadev Kirana Store','Sale','15400','10000','5400','UPI','Old Vyapar Bill']]);
  }
  return { render, setSource, setEntity, setDupMode, setMap, clearParsed, switchSheet, handleFile, executeImport, undoLastImport, downloadSample };
})();
