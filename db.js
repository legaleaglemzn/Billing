window.VX = window.VX || {};

VX.db = (function() {
  const LS_KEY = 'VYAPARX_ULTRA_ERP_V1';
  const IDB_NAME = 'VyaparXUltraDB';
  const IDB_STORE = 'snapshots';

  function defaultFirm(name) {
    return {
      id: VX.utils.uid('firm'),
      name: name || 'मेरा व्यापार एंटरप्राइजेज',
      tagline: 'होलसेल एवं रिटेल डिस्ट्रीब्यूटर',
      gstin: '09AABCV1234F1Z5',
      state: '09-Uttar Pradesh',
      phone: '9897000000',
      email: 'billing@vyaparx.in',
      address: 'मेन मार्केट, मुजफ्फरनगर, उत्तर प्रदेश - 251314',
      upiId: 'merchant@upi',
      bankName: 'State Bank of India',
      bankAcc: '30123456789',
      bankIfsc: 'SBIN0001234',
      logoDataUrl: '',
      signDataUrl: '',
      invoicePrefix: 'INV-26-',
      purchasePrefix: 'PUR-26-',
      estimatePrefix: 'EST-26-',
      challanPrefix: 'DC-26-',
      defaultTemplate: 'a4',
      printTerms: '1. बिका हुआ माल वापस नहीं होगा।\n2. सभी विवाद स्थानीय न्यायालय के अधीन होंगे।\n3. भुगतान देय तिथि तक अवश्य करें।',
      customFields: ['वाहन नं. (Vehicle No)', 'बीट / रूट (Route)', 'सेल्समैन (Salesman)'],
      fy: '2026-27',
      routes: ['जानसठ', 'मीरापुर', 'मोरना', 'खतौली', 'मुजफ्फरनगर', 'भोपा'],
      godowns: ['Main Godown', 'Shop Counter'],
      parties: [], items: [], invoices: [], payments: [], expenses: [],
      staff: [], attendance: {}, payrollHistory: [], gallaLogs: [], auditLogs: []
    };
  }

  function createSeedState() {
    const firm = defaultFirm('श्री बालाजी डिस्ट्रीब्यूटर्स (डेमो)');
    const today = VX.utils.todayISO();
    const dMinus = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

    const p1 = { id: 'p_1', name: 'शर्मा किराना स्टोर', type: 'Customer', phone: '9897111222', gstin: '09AABCS1122K1Z1', state: '09-Uttar Pradesh', address: 'मेन बाज़ार, जानसठ', route: 'जानसठ', openingBal: 8500, creditLimit: 40000, priceTier: 'wholesale' };
    const p2 = { id: 'p_2', name: 'गुप्ता प्रोविज़न स्टोर', type: 'Customer', phone: '9837222333', gstin: '', state: '09-Uttar Pradesh', address: 'बस स्टैंड, मीरापुर', route: 'मीरापुर', openingBal: 4200, creditLimit: 25000, priceTier: 'retail' };
    const p3 = { id: 'p_3', name: 'रस्तोगी ट्रेडर्स', type: 'Customer', phone: '9719333444', gstin: '09AADCR4455G1Z8', state: '09-Uttar Pradesh', address: 'जी.टी. रोड, खतौली', route: 'खतौली', openingBal: 18500, creditLimit: 50000, priceTier: 'wholesale' };
    const p4 = { id: 'p_4', name: 'नॉर्थ इंडिया सोप मिल्स (सप्लायर)', type: 'Supplier', phone: '9810444555', gstin: '09AAACN8877H1Z2', state: '09-Uttar Pradesh', address: 'इंडस्ट्रियल एरिया, सहारनपुर', route: 'मुजफ्फरनगर', openingBal: -35000, creditLimit: 200000, priceTier: 'wholesale' };
    firm.parties = [p1, p2, p3, p4];

    firm.items = [
      { id: 'it_1', name: 'दावत बाथिंग सोप 100g (बॉक्स 24)', code: 'DWT100', hsn: '3401', category: 'Bathing Soap', unit: 'Box', secUnit: 'Pcs', convRate: 24, mrp: 720, salePrice: 560, wholesalePrice: 520, purchasePrice: 440, taxRate: 18, stock: 74, minStock: 15, batchNo: 'B2609', expiry: '2027-09-30', godown: 'Main Godown' },
      { id: 'it_2', name: 'नियो लाइम सोप 125g (बॉक्स 24)', code: 'NJO125', hsn: '3401', category: 'Bathing Soap', unit: 'Box', secUnit: 'Pcs', convRate: 24, mrp: 840, salePrice: 640, wholesalePrice: 595, purchasePrice: 500, taxRate: 18, stock: 58, minStock: 12, batchNo: 'N2610', expiry: '2027-01-25', godown: 'Main Godown' },
      { id: 'it_3', name: 'पावरवॉश डिशवॉश टब 500g', code: 'PWD500', hsn: '3402', category: 'Dishwash', unit: 'Pcs', secUnit: 'Pcs', convRate: 1, mrp: 115, salePrice: 92, wholesalePrice: 85, purchasePrice: 68, taxRate: 18, stock: 125, minStock: 25, batchNo: 'PW112', expiry: '2027-06-30', godown: 'Shop Counter' },
      { id: 'it_4', name: 'स्पार्कल डिटर्जेंट पाउडर 1Kg (बैग 10)', code: 'SPK1KG', hsn: '3402', category: 'Detergent', unit: 'Bag', secUnit: 'Pcs', convRate: 10, mrp: 950, salePrice: 780, wholesalePrice: 740, purchasePrice: 620, taxRate: 18, stock: 9, minStock: 10, batchNo: 'SP884', expiry: '2027-12-31', godown: 'Main Godown' },
      { id: 'it_5', name: 'क्लीनमॅक्स फ्लोर क्लीनर 1L (केस 12)', code: 'CLM1L', hsn: '3402', category: 'Cleaner', unit: 'Case', secUnit: 'Bottle', convRate: 12, mrp: 1320, salePrice: 1040, wholesalePrice: 980, purchasePrice: 810, taxRate: 18, stock: 26, minStock: 8, batchNo: 'CM401', expiry: '2026-12-28', godown: 'Main Godown' }
    ];

    firm.staff = [
      { id: 'st_1', name: 'सागर कुमार', role: 'फील्ड सेल्समैन', phone: '9897555666', salaryType: 'Monthly', baseSalary: 14000, commissionPct: 1.5, joinDate: '2025-04-01', advanceBal: 2000, cashInHand: 3500, upi: 'sagar@upi', active: true },
      { id: 'st_2', name: 'राहुल सैनी', role: 'गोदाम व बिलिंग सहायक', phone: '9837666777', salaryType: 'Monthly', baseSalary: 11500, commissionPct: 0, joinDate: '2025-08-15', advanceBal: 1000, cashInHand: 0, upi: 'rahul@upi', active: true },
      { id: 'st_3', name: 'मोनू ड्राइवर', role: 'डिलीवरी लोडर ड्राइवर', phone: '9719777888', salaryType: 'Daily', baseSalary: 450, commissionPct: 0, joinDate: '2026-01-10', advanceBal: 500, cashInHand: 0, upi: '', active: true }
    ];

    const ym = VX.utils.monthISO();
    const curDay = new Date().getDate();
    firm.attendance[ym] = {};
    firm.staff.forEach((s, si) => {
      firm.attendance[ym][s.id] = {};
      for (let d = 1; d <= curDay; d++) {
        const st = (d % 7 === 0) ? 'L' : ((si === 2 && d === 4) ? 'A' : (si === 1 && d === 6 ? 'HD' : 'P'));
        firm.attendance[ym][s.id][d] = { status: st, ot: (d === 3 && si === 0) ? 2 : 0, fine: 0 };
      }
    });

    firm.invoices = [
      {
        id: 'inv_1', type: 'Sale', docNo: 'INV-26-001', date: dMinus(5), dueDate: dMinus(0),
        partyId: 'p_1', partyName: p1.name, partyPhone: p1.phone, partyGstin: p1.gstin, partyState: p1.state, route: p1.route, salesmanId: 'st_1',
        isGst: true, interState: false,
        items: [
          { itemId: 'it_1', name: 'दावत बाथिंग सोप 100g (बॉक्स 24)', hsn: '3401', batchNo: 'B2609', expiry: '2027-09-30', unit: 'Box', qty: 10, freeQty: 1, rate: 520, purchasePrice: 440, discPct: 0, taxRate: 18, taxable: 5200, taxAmt: 936, total: 6136 },
          { itemId: 'it_3', name: 'पावरवॉश डिशवॉश टब 500g', hsn: '3402', batchNo: 'PW112', expiry: '2027-06-30', unit: 'Pcs', qty: 20, freeQty: 0, rate: 85, purchasePrice: 68, discPct: 0, taxRate: 18, taxable: 1700, taxAmt: 306, total: 2006 }
        ],
        subTotal: 6900, totalTax: 1242, cgst: 621, sgst: 621, igst: 0, billDiscount: 0, otherCharges: 0, roundOff: 0, grandTotal: 8142,
        paidCash: 3000, paidUpi: 2000, paidBank: 0, paidTotal: 5000, balanceDue: 3142, paymentMode: 'Split', notes: '10+1 स्कीम लागू', customValues: { 'वाहन नं. (Vehicle No)': 'UP12AT4512', 'बीट / रूट (Route)': 'जानसठ' }
      },
      {
        id: 'inv_2', type: 'Sale', docNo: 'INV-26-002', date: dMinus(2), dueDate: today,
        partyId: 'p_3', partyName: p3.name, partyPhone: p3.phone, partyGstin: p3.gstin, partyState: p3.state, route: p3.route, salesmanId: 'st_1',
        isGst: true, interState: false,
        items: [{ itemId: 'it_2', name: 'नियो लाइम सोप 125g (बॉक्स 24)', hsn: '3401', batchNo: 'N2610', expiry: '2027-01-25', unit: 'Box', qty: 20, freeQty: 2, rate: 595, purchasePrice: 500, discPct: 2, taxRate: 18, taxable: 11662, taxAmt: 2099.16, total: 13761.16 }],
        subTotal: 11662, totalTax: 2099.16, cgst: 1049.58, sgst: 1049.58, igst: 0, billDiscount: 0, otherCharges: 0, roundOff: -0.16, grandTotal: 13761,
        paidCash: 5000, paidUpi: 0, paidBank: 0, paidTotal: 5000, balanceDue: 8761, paymentMode: 'Cash', notes: 'खतौली सप्लाई', customValues: {}
      },
      {
        id: 'inv_3', type: 'Sale', docNo: 'INV-26-003', date: today, dueDate: today,
        partyId: 'p_2', partyName: p2.name, partyPhone: p2.phone, partyGstin: '', partyState: p2.state, route: p2.route, salesmanId: 'st_1',
        isGst: true, interState: false,
        items: [{ itemId: 'it_4', name: 'स्पार्कल डिटर्जेंट पाउडर 1Kg (बैग 10)', hsn: '3402', batchNo: 'SP884', expiry: '2027-12-31', unit: 'Bag', qty: 6, freeQty: 0, rate: 780, purchasePrice: 620, discPct: 0, taxRate: 18, taxable: 4680, taxAmt: 842.4, total: 5522.4 }],
        subTotal: 4680, totalTax: 842.4, cgst: 421.2, sgst: 421.2, igst: 0, billDiscount: 0, otherCharges: 0, roundOff: -0.4, grandTotal: 5522,
        paidCash: 5522, paidUpi: 0, paidBank: 0, paidTotal: 5522, balanceDue: 0, paymentMode: 'Cash', notes: 'नकद भुगतान', customValues: {}
      },
      {
        id: 'inv_4', type: 'Purchase', docNo: 'PUR-26-001', date: dMinus(7), dueDate: dMinus(0),
        partyId: 'p_4', partyName: p4.name, partyPhone: p4.phone, partyGstin: p4.gstin, partyState: p4.state, route: 'मुजफ्फरनगर', salesmanId: '',
        isGst: true, interState: false,
        items: [{ itemId: 'it_1', name: 'दावत बाथिंग सोप 100g (बॉक्स 24)', hsn: '3401', batchNo: 'B2609', expiry: '2027-09-30', unit: 'Box', qty: 50, freeQty: 0, rate: 440, purchasePrice: 440, discPct: 0, taxRate: 18, taxable: 22000, taxAmt: 3960, total: 25960 }],
        subTotal: 22000, totalTax: 3960, cgst: 1980, sgst: 1980, igst: 0, billDiscount: 0, otherCharges: 600, roundOff: 0, grandTotal: 26560,
        paidCash: 0, paidUpi: 0, paidBank: 15000, paidTotal: 15000, balanceDue: 11560, paymentMode: 'Bank', notes: 'सहारनपुर फैक्ट्री बिल', customValues: {}
      }
    ];

    firm.payments = [{ id: 'pay_1', type: 'In', date: dMinus(1), partyId: 'p_1', partyName: p1.name, amount: 4000, mode: 'UPI', refNo: 'UPI442198', notes: 'पिछले उधार की उगाही', salesmanId: 'st_1' }];
    firm.expenses = [
      { id: 'exp_1', date: dMinus(3), category: 'दुकान किराया / बिजली', amount: 3200, mode: 'Cash', notes: 'बिजली बिल भुगतान' },
      { id: 'exp_2', date: today, category: 'डीज़ल / किराया (Transport)', amount: 650, mode: 'Cash', notes: 'मीरापुर-जानसठ डिलीवरी' }
    ];
    firm.auditLogs = [{ id: 'aud_1', ts: new Date().toISOString(), module: 'System', action: 'Init', details: 'VyaparX Ultra ERP डेमो डेटा के साथ तैयार हुआ।' }];

    return {
      version: '1.0.0', activeFirmId: firm.id, firms: [firm],
      security: { pinEnabled: false, pinHash: '' },
      ui: { lang: 'hi', theme: 'light', primaryColor: '#0f766e', fontScale: 1, modules: { billing: true, parties: true, inventory: true, payments: true, staff: true, reports: true, import: true } }
    };
  }

  let state = null, idbConn = null;
  function openIDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (e) => { if (!e.target.result.objectStoreNames.contains(IDB_STORE)) e.target.result.createObjectStore(IDB_STORE); };
        req.onsuccess = (e) => { idbConn = e.target.result; resolve(idbConn); };
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  async function saveIDB(dataObj) {
    try { const db = idbConn || await openIDB(); if (db) db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(dataObj, 'main'); } catch (e) {}
  }
  function loadIDB() {
    return new Promise(async (resolve) => {
      try {
        const db = idbConn || await openIDB();
        if (!db) return resolve(null);
        const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get('main');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  async function init() {
    let loaded = null;
    try { const raw = localStorage.getItem(LS_KEY); if (raw) loaded = JSON.parse(raw); } catch (e) {}
    const idbData = await loadIDB();
    if (idbData && (!loaded || (idbData._savedAt || 0) > (loaded._savedAt || 0))) loaded = idbData;
    state = loaded || createSeedState();
    if (!state.firms || !state.firms.length) state = createSeedState();
    if (!state.ui) state.ui = createSeedState().ui;
    if (!state.security) state.security = { pinEnabled: false, pinHash: '' };
    save();
    return state;
  }
  function save() {
    if (!state) return;
    state._savedAt = Date.now();
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
    saveIDB(state);
  }
  function firm() { return state.firms.find(f => f.id === state.activeFirmId) || state.firms[0]; }
  function logAudit(module, action, details) {
    const f = firm();
    if (!f.auditLogs) f.auditLogs = [];
    f.auditLogs.unshift({ id: VX.utils.uid('aud'), ts: new Date().toISOString(), module, action, details });
    if (f.auditLogs.length > 500) f.auditLogs.length = 500;
  }
  function getPartyBalance(partyId) {
    const f = firm();
    const p = f.parties.find(x => x.id === partyId);
    if (!p) return 0;
    let bal = VX.utils.num(p.openingBal);
    for (let inv of f.invoices) {
      if (inv.partyId !== partyId) continue;
      if (inv.type === 'Sale') bal += VX.utils.num(inv.balanceDue);
      else if (inv.type === 'Sale Return') bal -= VX.utils.num(inv.balanceDue);
      else if (inv.type === 'Purchase') bal -= VX.utils.num(inv.balanceDue);
      else if (inv.type === 'Purchase Return') bal += VX.utils.num(inv.balanceDue);
    }
    for (let pay of f.payments) {
      if (pay.partyId !== partyId) continue;
      if (pay.type === 'In') bal -= VX.utils.num(pay.amount);
      else if (pay.type === 'Out') bal += VX.utils.num(pay.amount);
    }
    return Math.round(bal * 100) / 100;
  }
  async function hashPin(pin) {
    const str = 'VX_SALT_' + String(pin);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'fnv_' + (h >>> 0).toString(16);
  }
  async function exportEncryptedBackup(password) {
    const payload = JSON.stringify(state);
    let outObj;
    if (password && window.crypto && crypto.subtle) {
      const enc = new TextEncoder(), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(payload));
      const toB64 = (u8) => { let bin = ''; for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]); return btoa(bin); };
      outObj = { app: 'VyaparXUltra', enc: 'AES-256-GCM', salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(cipher)) };
    } else if (password) {
      const bytes = new TextEncoder().encode(payload), pw = new TextEncoder().encode(password), out = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ pw[i % pw.length] ^ ((i * 31) & 255);
      let bin = ''; for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
      outObj = { app: 'VyaparXUltra', enc: 'VX-OFFLINE-XOR', check: await hashPin(password), data: btoa(bin) };
    } else {
      outObj = { app: 'VyaparXUltra', enc: 'PLAIN', data: state };
    }
    const blob = new Blob([JSON.stringify(outObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'VyaparX_Backup_' + VX.utils.todayISO() + '.vxultra';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logAudit('Security', 'Backup', 'बैकअप फाइल डाउनलोड की गई (' + outObj.enc + ')');
    save();
  }
  async function importEncryptedBackup(text, password) {
    const obj = JSON.parse(text);
    if (!obj || obj.app !== 'VyaparXUltra') throw new Error('यह मान्य VyaparX Ultra बैकअप फाइल नहीं है।');
    let restored;
    if (obj.enc === 'PLAIN') restored = obj.data;
    else if (obj.enc === 'AES-256-GCM') {
      if (!password) throw new Error('कृपया बैकअप पासवर्ड दर्ज करें।');
      const fromB64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      const enc = new TextEncoder();
      const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: fromB64(obj.salt), iterations: 100000, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(obj.iv) }, key, fromB64(obj.data));
      restored = JSON.parse(new TextDecoder().decode(plain));
    } else if (obj.enc === 'VX-OFFLINE-XOR') {
      if (!password) throw new Error('कृपया बैकअप पासवर्ड दर्ज करें।');
      if (obj.check !== await hashPin(password)) throw new Error('पासवर्ड गलत है!');
      const bin = atob(obj.data), pw = new TextEncoder().encode(password), out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) ^ pw[i % pw.length] ^ ((i * 31) & 255);
      restored = JSON.parse(new TextDecoder().decode(out));
    } else throw new Error('अज्ञात बैकअप फॉर्मेट।');
    state = restored; save(); return state;
  }
  function startFreshFirm(name) {
    const f = defaultFirm(name || 'मेरा नया बिज़नेस');
    state.firms = [f]; state.activeFirmId = f.id;
    logAudit('System', 'Fresh Start', 'डेमो डेटा साफ करके नया बिज़नेस शुरू किया गया।'); save();
  }
  function addFirm(name) {
    const f = defaultFirm(name);
    state.firms.push(f); state.activeFirmId = f.id;
    logAudit('System', 'New Firm', 'नई फर्म जोड़ी गई: ' + name); save(); return f;
  }
  function nextDocNo(type) {
    const f = firm();
    const map = { 'Sale': f.invoicePrefix || 'INV-', 'Purchase': f.purchasePrefix || 'PUR-', 'Estimate': f.estimatePrefix || 'EST-', 'Challan': f.challanPrefix || 'DC-', 'Sale Order': 'SO-', 'Sale Return': 'CN-', 'Purchase Return': 'DN-' };
    return (map[type] || 'DOC-') + String(f.invoices.filter(x => x.type === type).length + 1).padStart(3, '0');
  }
  return { get state() { return state; }, init, save, firm, logAudit, getPartyBalance, hashPin, exportEncryptedBackup, importEncryptedBackup, startFreshFirm, addFirm, nextDocNo, defaultFirm };
})();
