window.VX = window.VX || {};

VX.reports = (function() {
  let activeReportId = null, searchQ = '', fromDate = '', toDate = '';
  const CATALOG = [
    { id: 'sale_register', cat: 'बिक्री व मुनाफा', title: 'सेल रजिस्टर (Bill-wise)', desc: 'सभी बिक्री बिलों का संपूर्ण विवरण' },
    { id: 'purchase_register', cat: 'बिक्री व मुनाफा', title: 'खरीद रजिस्टर (Purchase)', desc: 'सप्लायर्स से खरीदे गए सभी बिल' },
    { id: 'bill_profit', cat: 'बिक्री व मुनाफा', title: 'बिल-वार असली मुनाफा', desc: 'हर बिल पर खरीद लागत घटाकर शुद्ध लाभ व मार्जिन %' },
    { id: 'item_profit', cat: 'बिक्री व मुनाफा', title: 'आइटम-वार बिक्री व मुनाफा', desc: 'कौन-सा प्रोडक्ट सबसे ज़्यादा मुनाफा दे रहा है' },
    { id: 'party_sale', cat: 'बिक्री व मुनाफा', title: 'पार्टी-वार टॉप ग्राहक', desc: 'सबसे बड़े ग्राहकों की बिक्री रैंकिंग' },
    { id: 'route_sale', cat: 'बिक्री व मुनाफा', title: 'रूट / बीट-वार बिक्री', desc: 'किस क्षेत्र से कितनी बिक्री हुई' },
    { id: 'salesman_perf', cat: 'बिक्री व मुनाफा', title: 'सेल्समैन परफॉर्मेंस व कमीशन', desc: 'हर सेल्समैन की कुल बिक्री, उगाही व कमीशन' },
    { id: 'scheme_cost', cat: 'बिक्री व मुनाफा', title: 'फ्री स्कीम (10+1) लागत', desc: 'मुफ़्त दिए गए माल की कुल लागत का हिसाब' },
    { id: 'day_book', cat: 'बिक्री व मुनाफा', title: 'संपूर्ण डे-बुक (Day Book)', desc: 'तारीख-वार हर बिल, पेमेंट व खर्च की एंट्री' },
    { id: 'gstr1_b2b', cat: 'GST व टैक्स', title: 'GSTR-1 (B2B बिक्री)', desc: 'GSTIN वाली पार्टियों को की गई बिक्री' },
    { id: 'gstr1_b2c', cat: 'GST व टैक्स', title: 'GSTR-1 (B2C बिक्री)', desc: 'बिना GSTIN वाले ग्राहकों की बिक्री' },
    { id: 'gstr2_pur', cat: 'GST व टैक्स', title: 'GSTR-2B खरीद मिलान (ITC)', desc: 'खरीद बिलों पर मिलने वाला इनपुट टैक्स क्रेडिट' },
    { id: 'gstr3b', cat: 'GST व टैक्स', title: 'GSTR-3B मासिक टैक्स सारांश', desc: 'आउटपुट GST बनाम इनपुट ITC और नेट टैक्स देनदारी' },
    { id: 'hsn_summary', cat: 'GST व टैक्स', title: 'HSN-वार टैक्स सारांश', desc: 'GST पोर्टल पर भरने के लिए सटीक HSN समरी' },
    { id: 'tax_rate_wise', cat: 'GST व टैक्स', title: 'GST स्लैब-वार रिपोर्ट', desc: '0%, 5%, 12%, 18%, 28% के अनुसार बिक्री' },
    { id: 'eway_reg', cat: 'GST व टैक्स', title: 'E-Way Bill रजिस्टर (₹50k+)', desc: '₹50,000 या अधिक वाले सभी चालान/बिल' },
    { id: 'all_rec', cat: 'उधार व कैशफ्लो', title: 'कुल लेना है (Receivables)', desc: 'जिन ग्राहकों से पैसा आना बाकी है' },
    { id: 'all_pay', cat: 'उधार व कैशफ्लो', title: 'कुल देना है (Payables)', desc: 'जिन सप्लायर्स को भुगतान करना है' },
    { id: 'aging', cat: 'उधार व कैशफ्लो', title: 'उधार एजिंग (0-15-30-60+ दिन)', desc: 'कितना पुराना पैसा किस पार्टी पर फँसा है' },
    { id: 'credit_breach', cat: 'उधार व कैशफ्लो', title: 'क्रेडिट लिमिट अलर्ट लिस्ट', desc: 'लिमिट पार कर चुकी जोखिम वाली पार्टियाँ' },
    { id: 'beat_collection', cat: 'उधार व कैशफ्लो', title: 'रूट-वार बकाया सारांश', desc: 'किस बीट में कितना उधार अटका हुआ है' },
    { id: 'cash_bank', cat: 'उधार व कैशफ्लो', title: 'कैश, UPI व बैंक फ्लो', desc: 'भुगतान के हर माध्यम की आवक-जावक' },
    { id: 'galla_history', cat: 'उधार व कैशफ्लो', title: 'दैनिक गल्ला मिलान इतिहास', desc: 'रोज़ के गल्ला क्लोज़िंग व कम-ज्यादा अंतर' },
    { id: 'unpaid_bills', cat: 'उधार व कैशफ्लो', title: 'बकाया / अधूरे भुगतान वाले बिल', desc: 'जिन बिलों पर अभी भी उधार शेष है' },
    { id: 'stock_summary', cat: 'स्टॉक व Marg विश्लेषण', title: 'स्टॉक वैल्यूएशन रिपोर्ट', desc: 'खरीद मूल्य बनाम सेल मूल्य पर कुल माल' },
    { id: 'low_stock', cat: 'स्टॉक व Marg विश्लेषण', title: 'लो-स्टॉक / री-ऑर्डर लिस्ट', desc: 'जो माल तुरंत मँगवाना आवश्यक है' },
    { id: 'expiry_alert', cat: 'स्टॉक व Marg विश्लेषण', title: 'बैच व एक्सपायरी अलर्ट', desc: 'एक्सपायर हो चुके या 90 दिन में होने वाले बैच' },
    { id: 'dead_stock', cat: 'स्टॉक व Marg विश्लेषण', title: 'डेड स्टॉक (बिना बिक्री वाला)', desc: 'गोदाम में पड़ा माल जो अभी तक नहीं बिका' },
    { id: 'abc_analysis', cat: 'स्टॉक व Marg विश्लेषण', title: 'ABC विश्लेषण (80/20 नियम)', desc: 'A (हीरो), B (मध्यम) व C (धीमे) आइटम' },
    { id: 'godown_stock', cat: 'स्टॉक व Marg विश्लेषण', title: 'गोदाम-वार स्टॉक रिपोर्ट', desc: 'हर गोदाम में उपलब्ध माल की कीमत' },
    { id: 'neg_stock', cat: 'स्टॉक व Marg विश्लेषण', title: 'नेगेटिव / ज़ीरो स्टॉक', desc: 'शून्य या माइनस में चल रहे आइटम्स' },
    { id: 'item_margin', cat: 'स्टॉक व Marg विश्लेषण', title: 'आइटम मार्जिन रेट कार्ड', desc: 'खरीद, होलसेल, सेल और MRP का पूरा चार्ट' },
    { id: 'challan_est', cat: 'स्टॉक व Marg विश्लेषण', title: 'पेंडिंग एस्टीमेट, चालान व ऑर्डर', desc: 'कच्चे बिल व चालान जिन्हें पक्का करना बाकी है' },
    { id: 'staff_att', cat: 'स्टाफ, वित्त व ऑडिट', title: 'स्टाफ अटेंडेंस सारांश', desc: 'चालू माह के P, HD, A, L व ओवरटाइम' },
    { id: 'staff_payroll', cat: 'स्टाफ, वित्त व ऑडिट', title: 'मासिक पेरोल व वेतन शीट', desc: 'स्टाफ का अर्जित वेतन, कमीशन व नेट देय' },
    { id: 'staff_adv_cash', cat: 'स्टाफ, वित्त व ऑडिट', title: 'स्टाफ एडवांस व उगाही कैश', desc: 'कर्मचारियों के पास बकाया एडवांस व कैश' },
    { id: 'expense_cat', cat: 'स्टाफ, वित्त व ऑडिट', title: 'कैटेगरी-वार खर्च रिपोर्ट', desc: 'डीज़ल, किराया, बिजली व सैलरी का प्रतिशत' },
    { id: 'pnl', cat: 'स्टाफ, वित्त व ऑडिट', title: 'लाभ-हानि खाता (P&L Statement)', desc: 'सकल लाभ, कुल खर्च व शुद्ध मुनाफा' },
    { id: 'balance_sheet', cat: 'स्टाफ, वित्त व ऑडिट', title: 'बैलेंस शीट (संपत्ति व देनदारी)', desc: 'स्टॉक + उधार + कैश बनाम सप्लायर देनदारी' },
    { id: 'trial_balance', cat: 'स्टाफ, वित्त व ऑडिट', title: 'ट्रायल बैलेंस (Trial Balance)', desc: 'मुख्य खातों का डेबिट-क्रेडिट सारांश' },
    { id: 'health_score', cat: 'स्टाफ, वित्त व ऑडिट', title: 'बिज़नेस हेल्थ स्कोरकार्ड (0–100)', desc: 'कमाई, उधार वसूली व स्टॉक स्वास्थ्य का स्कोर' },
    { id: 'audit_trail', cat: 'स्टाफ, वित्त व ऑडिट', title: 'संपूर्ण सुरक्षा ऑडिट लॉग', desc: 'ऐप में हुए हर बदलाव, डिलीट व बैकअप का रिकॉर्ड' }
  ];

  function inRange(d) { return (!d || ((!fromDate || d >= fromDate) && (!toDate || d <= toDate))); }
  function buildReportData(id) {
    const f = VX.db.firm(), sales = f.invoices.filter(i => i.type === 'Sale' && inRange(i.date)), purchases = f.invoices.filter(i => i.type === 'Purchase' && inRange(i.date)), expenses = f.expenses.filter(e => inRange(e.date)), today = VX.utils.todayISO();
    const meta = CATALOG.find(c => c.id === id) || { title: 'रिपोर्ट', desc: '' };
    let headers = [], rows = [], summary = [];
    if (id === 'sale_register') {
      headers = ['तारीख','बिल नं.','पार्टी','रूट','टैक्सेबल','GST','कुल राशि','प्राप्त','बकाया'];
      rows = sales.map(i => [VX.utils.fmtDate(i.date), i.docNo, i.partyName, i.route || '-', i.subTotal.toFixed(2), i.totalTax.toFixed(2), i.grandTotal.toFixed(2), i.paidTotal.toFixed(2), i.balanceDue.toFixed(2)]);
      summary = [{ k: 'कुल बिल', v: sales.length }, { k: 'कुल बिक्री', v: VX.utils.fmtINR(sales.reduce((s,i)=>s+i.grandTotal,0)) }, { k: 'कुल बकाया', v: VX.utils.fmtINR(sales.reduce((s,i)=>s+i.balanceDue,0)) }];
    } else if (id === 'purchase_register') {
      headers = ['तारीख','बिल नं.','सप्लायर','टैक्सेबल','GST (ITC)','कुल राशि','भुगतान','बकाया'];
      rows = purchases.map(i => [VX.utils.fmtDate(i.date), i.docNo, i.partyName, i.subTotal.toFixed(2), i.totalTax.toFixed(2), i.grandTotal.toFixed(2), i.paidTotal.toFixed(2), i.balanceDue.toFixed(2)]);
      summary = [{ k: 'कुल खरीद बिल', v: purchases.length }, { k: 'कुल खरीद', v: VX.utils.fmtINR(purchases.reduce((s,i)=>s+i.grandTotal,0)) }];
    } else if (id === 'bill_profit') {
      headers = ['तारीख','बिल नं.','पार्टी','बिक्री (टैक्सेबल)','खरीद लागत (फ्री सहित)','असली मुनाफा (₹)','मार्जिन %'];
      let totP = 0, totS = 0;
      rows = sales.map(i => { const cost = (i.items || []).reduce((s, it) => s + (VX.utils.num(it.qty) + VX.utils.num(it.freeQty)) * VX.utils.num(it.purchasePrice), 0); const prof = i.subTotal - cost; totP += prof; totS += i.subTotal; return [VX.utils.fmtDate(i.date), i.docNo, i.partyName, i.subTotal.toFixed(2), cost.toFixed(2), prof.toFixed(2), (i.subTotal > 0 ? (prof / i.subTotal * 100).toFixed(1) : '0') + '%']; });
      summary = [{ k: 'टैक्सेबल बिक्री', v: VX.utils.fmtINR(totS) }, { k: 'कुल असली मुनाफा', v: VX.utils.fmtINR(totP) }, { k: 'औसत मार्जिन', v: (totS > 0 ? (totP / totS * 100).toFixed(1) : '0') + '%' }];
    } else if (id === 'item_profit') {
      const m = {}; sales.forEach(inv => (inv.items || []).forEach(it => { const k = it.name; if (!m[k]) m[k] = { name: k, qty: 0, free: 0, rev: 0, cost: 0 }; m[k].qty += VX.utils.num(it.qty); m[k].free += VX.utils.num(it.freeQty); m[k].rev += VX.utils.num(it.taxable); m[k].cost += (VX.utils.num(it.qty) + VX.utils.num(it.freeQty)) * VX.utils.num(it.purchasePrice); }));
      headers = ['आइटम का नाम','बिकी मात्रा','फ्री मात्रा','कुल बिक्री (₹)','लागत (₹)','मुनाफा (₹)','मार्जिन %'];
      rows = Object.values(m).sort((a,b) => (b.rev - b.cost) - (a.rev - a.cost)).map(x => { const p = x.rev - x.cost; return [x.name, x.qty, x.free, x.rev.toFixed(2), x.cost.toFixed(2), p.toFixed(2), (x.rev > 0 ? (p / x.rev * 100).toFixed(1) : '0') + '%']; });
    } else if (id === 'party_sale') {
      const m = {}; sales.forEach(i => { if (!m[i.partyName]) m[i.partyName] = { name: i.partyName, bills: 0, total: 0, paid: 0, due: 0 }; m[i.partyName].bills++; m[i.partyName].total += i.grandTotal; m[i.partyName].paid += i.paidTotal; m[i.partyName].due += i.balanceDue; });
      headers = ['पार्टी का नाम','कुल बिल','कुल बिक्री (₹)','प्राप्त (₹)','बकाया (₹)'];
      rows = Object.values(m).sort((a,b) => b.total - a.total).map(x => [x.name, x.bills, x.total.toFixed(2), x.paid.toFixed(2), x.due.toFixed(2)]);
    } else if (id === 'route_sale') {
      const m = {}; sales.forEach(i => { const r = i.route || 'अन्य'; if (!m[r]) m[r] = { r, bills: 0, total: 0, due: 0 }; m[r].bills++; m[r].total += i.grandTotal; m[r].due += i.balanceDue; });
      headers = ['रूट / बीट','बिल संख्या','कुल बिक्री (₹)','बकाया (₹)'];
      rows = Object.values(m).sort((a,b) => b.total - a.total).map(x => [x.r, x.bills, x.total.toFixed(2), x.due.toFixed(2)]);
    } else if (id === 'salesman_perf') {
      headers = ['सेल्समैन','बिल संख्या','कुल बिक्री (₹)','कमीशन %','अर्जित कमीशन (₹)','हाथ में कैश (₹)'];
      rows = (f.staff || []).map(st => { const stSales = sales.filter(i => i.salesmanId === st.id), tot = stSales.reduce((s, i) => s + i.grandTotal, 0); return [st.name, stSales.length, tot.toFixed(2), (st.commissionPct || 0) + '%', (tot * VX.utils.num(st.commissionPct) / 100).toFixed(2), VX.utils.num(st.cashInHand).toFixed(2)]; });
    } else if (id === 'scheme_cost') {
      headers = ['तारीख','बिल नं.','पार्टी','आइटम','फ्री मात्रा','अनुमानित लागत (₹)']; let totCost = 0;
      sales.forEach(inv => (inv.items || []).forEach(it => { if (VX.utils.num(it.freeQty) > 0) { const c = VX.utils.num(it.freeQty) * VX.utils.num(it.purchasePrice); totCost += c; rows.push([VX.utils.fmtDate(inv.date), inv.docNo, inv.partyName, it.name, it.freeQty + ' ' + it.unit, c.toFixed(2)]); } }));
      summary = [{ k: 'कुल फ्री स्कीम लागत', v: VX.utils.fmtINR(totCost) }];
    } else if (id === 'day_book') {
      headers = ['तारीख','प्रकार','रेफरेंस / विवरण','आवक / In (₹)','जावक / Out (₹)']; const entries = [];
      f.invoices.filter(i => inRange(i.date)).forEach(i => entries.push({ d: i.date, t: i.type, ref: i.docNo + ' - ' + i.partyName, inA: i.type === 'Sale' ? i.paidTotal : 0, outA: i.type === 'Purchase' ? i.paidTotal : 0 }));
      f.payments.filter(p => inRange(p.date)).forEach(p => entries.push({ d: p.date, t: 'Payment ' + p.type, ref: p.partyName + ' (' + p.mode + ')', inA: p.type === 'In' ? p.amount : 0, outA: p.type === 'Out' ? p.amount : 0 }));
      expenses.forEach(e => entries.push({ d: e.date, t: 'Expense', ref: e.category + ' - ' + (e.notes || ''), inA: 0, outA: e.amount }));
      entries.sort((a,b) => b.d.localeCompare(a.d));
      rows = entries.map(e => [VX.utils.fmtDate(e.d), e.t, e.ref, e.inA ? e.inA.toFixed(2) : '-', e.outA ? e.outA.toFixed(2) : '-']);
    } else if (id === 'gstr1_b2b' || id === 'gstr1_b2c') {
      const list = sales.filter(i => i.isGst && (id === 'gstr1_b2b' ? Boolean(i.partyGstin) : !i.partyGstin));
      headers = ['तारीख','बिल नं.','पार्टी','GSTIN','राज्य','टैक्सेबल','CGST','SGST','IGST','कुल'];
      rows = list.map(i => [VX.utils.fmtDate(i.date), i.docNo, i.partyName, i.partyGstin || 'Unregistered', i.partyState, i.subTotal.toFixed(2), i.cgst.toFixed(2), i.sgst.toFixed(2), i.igst.toFixed(2), i.grandTotal.toFixed(2)]);
      summary = [{ k: 'बिल संख्या', v: list.length }, { k: 'कुल GST', v: VX.utils.fmtINR(list.reduce((s,i)=>s+i.totalTax,0)) }];
    } else if (id === 'gstr2_pur') {
      const list = purchases.filter(i => i.isGst);
      headers = ['तारीख','बिल नं.','सप्लायर','GSTIN','टैक्सेबल','CGST (ITC)','SGST (ITC)','IGST (ITC)','कुल'];
      rows = list.map(i => [VX.utils.fmtDate(i.date), i.docNo, i.partyName, i.partyGstin || '-', i.subTotal.toFixed(2), i.cgst.toFixed(2), i.sgst.toFixed(2), i.igst.toFixed(2), i.grandTotal.toFixed(2)]);
      summary = [{ k: 'कुल उपलब्ध ITC', v: VX.utils.fmtINR(list.reduce((s,i)=>s+i.totalTax,0)) }];
    } else if (id === 'gstr3b') {
      const outC = sales.reduce((s,i)=>s+VX.utils.num(i.cgst),0), outS = sales.reduce((s,i)=>s+VX.utils.num(i.sgst),0), outI = sales.reduce((s,i)=>s+VX.utils.num(i.igst),0);
      const inC = purchases.reduce((s,i)=>s+VX.utils.num(i.cgst),0), inS = purchases.reduce((s,i)=>s+VX.utils.num(i.sgst),0), inI = purchases.reduce((s,i)=>s+VX.utils.num(i.igst),0);
      headers = ['मद (Particulars)','टैक्सेबल वैल्यू (₹)','CGST (₹)','SGST (₹)','IGST (₹)','कुल टैक्स (₹)'];
      rows = [['3.1 आउटवर्ड सप्लाई (बिक्री GST)', sales.reduce((s,i)=>s+i.subTotal,0).toFixed(2), outC.toFixed(2), outS.toFixed(2), outI.toFixed(2), (outC+outS+outI).toFixed(2)], ['4. इनपुट टैक्स क्रेडिट (खरीद ITC)', purchases.reduce((s,i)=>s+i.subTotal,0).toFixed(2), inC.toFixed(2), inS.toFixed(2), inI.toFixed(2), (inC+inS+inI).toFixed(2)], ['नेट देय GST (Output - ITC)', '-', (outC-inC).toFixed(2), (outS-inS).toFixed(2), (outI-inI).toFixed(2), ((outC+outS+outI)-(inC+inS+inI)).toFixed(2)]];
    } else if (id === 'hsn_summary') {
      const m = {}; sales.filter(i=>i.isGst).forEach(inv => (inv.items||[]).forEach(it => { const k = (it.hsn || 'N/A') + '_' + it.taxRate; if (!m[k]) m[k] = { hsn: it.hsn || 'N/A', rate: it.taxRate, qty: 0, taxable: 0, tax: 0 }; m[k].qty += VX.utils.num(it.qty); m[k].taxable += VX.utils.num(it.taxable); m[k].tax += VX.utils.num(it.taxAmt); }));
      headers = ['HSN कोड','GST रेट %','कुल मात्रा','टैक्सेबल वैल्यू (₹)','कुल टैक्स (₹)'];
      rows = Object.values(m).map(x => [x.hsn, x.rate + '%', x.qty, x.taxable.toFixed(2), x.tax.toFixed(2)]);
    } else if (id === 'tax_rate_wise') {
      const m = {}; sales.forEach(inv => (inv.items||[]).forEach(it => { const r = inv.isGst ? it.taxRate : 0; if (!m[r]) m[r] = { r, taxable: 0, tax: 0, total: 0 }; m[r].taxable += it.taxable; m[r].tax += it.taxAmt; m[r].total += it.total; }));
      headers = ['GST स्लैब','टैक्सेबल बिक्री (₹)','टैक्स राशि (₹)','कुल बिक्री (₹)'];
      rows = Object.values(m).sort((a,b)=>a.r-b.r).map(x => [x.r + '%', x.taxable.toFixed(2), x.tax.toFixed(2), x.total.toFixed(2)]);
    } else if (id === 'eway_reg') {
      headers = ['तारीख','बिल नं.','प्रकार','पार्टी','राज्य','कुल राशि (₹)'];
      rows = f.invoices.filter(i => i.grandTotal >= 50000 && inRange(i.date)).map(i => [VX.utils.fmtDate(i.date), i.docNo, i.type, i.partyName, i.partyState, i.grandTotal.toFixed(2)]);
    } else if (id === 'all_rec' || id === 'all_pay') {
      const list = f.parties.map(p => ({ p, bal: VX.db.getPartyBalance(p.id) })).filter(x => id === 'all_rec' ? x.bal > 0 : x.bal < 0).sort((a,b) => Math.abs(b.bal) - Math.abs(a.bal));
      headers = ['पार्टी का नाम','मोबाइल','रूट','बकाया राशि (₹)'];
      rows = list.map(x => [x.p.name, x.p.phone || '-', x.p.route || '-', Math.abs(x.bal).toFixed(2)]);
      summary = [{ k: 'कुल पार्टियाँ', v: list.length }, { k: 'कुल राशि', v: VX.utils.fmtINR(list.reduce((s,x)=>s+Math.abs(x.bal),0)) }];
    } else if (id === 'aging') {
      headers = ['पार्टी का नाम','रूट','0-15 दिन','16-30 दिन','31-60 दिन','60+ दिन (जोखिम)','कुल उधार (₹)'];
      f.parties.forEach(p => {
        const bal = VX.db.getPartyBalance(p.id); if (bal <= 0) return;
        let b15=0, b30=0, b60=0, bOld=0;
        const pSales = f.invoices.filter(i => i.partyId === p.id && i.type === 'Sale' && i.balanceDue > 0);
        if (pSales.length) pSales.forEach(i => { const age = VX.utils.daysBetween(i.date, today); if (age <= 15) b15 += i.balanceDue; else if (age <= 30) b30 += i.balanceDue; else if (age <= 60) b60 += i.balanceDue; else bOld += i.balanceDue; }); else bOld = bal;
        rows.push([p.name, p.route || '-', b15.toFixed(2), b30.toFixed(2), b60.toFixed(2), bOld.toFixed(2), bal.toFixed(2)]);
      });
    } else if (id === 'credit_breach') {
      headers = ['पार्टी','मोबाइल','तय लिमिट (₹)','मौजूदा उधार (₹)','अतिरिक्त (₹)'];
      f.parties.forEach(p => { const bal = VX.db.getPartyBalance(p.id); if (p.creditLimit > 0 && bal > p.creditLimit) rows.push([p.name, p.phone || '-', p.creditLimit.toFixed(2), bal.toFixed(2), (bal - p.creditLimit).toFixed(2)]); });
    } else if (id === 'beat_collection') {
      const m = {}; f.parties.forEach(p => { const bal = VX.db.getPartyBalance(p.id); if (bal <= 0) return; const r = p.route || 'अन्य'; if (!m[r]) m[r] = { r, cnt: 0, tot: 0 }; m[r].cnt++; m[r].tot += bal; });
      headers = ['रूट / बीट','बकाया पार्टियाँ','कुल उगाही शेष (₹)']; rows = Object.values(m).sort((a,b)=>b.tot-a.tot).map(x => [x.r, x.cnt, x.tot.toFixed(2)]);
    } else if (id === 'cash_bank') {
      let cIn=0, uIn=0, bIn=0, cOut=0, uOut=0, bOut=0;
      sales.forEach(i => { cIn += i.paidCash; uIn += i.paidUpi; bIn += i.paidBank; });
      purchases.forEach(i => { cOut += i.paidCash; uOut += i.paidUpi; bOut += i.paidBank; });
      f.payments.filter(p=>inRange(p.date)).forEach(p => { if (p.type === 'In') { if (p.mode==='Cash') cIn+=p.amount; else if (p.mode==='UPI') uIn+=p.amount; else bIn+=p.amount; } else { if (p.mode==='Cash') cOut+=p.amount; else if (p.mode==='UPI') uOut+=p.amount; else bOut+=p.amount; } });
      expenses.forEach(e => { if (e.mode==='Cash') cOut+=e.amount; else if (e.mode==='UPI') uOut+=e.amount; else bOut+=e.amount; });
      headers = ['माध्यम (Mode)','कुल आवक (In ₹)','कुल जावक (Out ₹)','नेट फ्लो (₹)'];
      rows = [['नकद (Cash)', cIn.toFixed(2), cOut.toFixed(2), (cIn-cOut).toFixed(2)], ['UPI / PhonePe', uIn.toFixed(2), uOut.toFixed(2), (uIn-uOut).toFixed(2)], ['बैंक / चेक', bIn.toFixed(2), bOut.toFixed(2), (bIn-bOut).toFixed(2)]];
    } else if (id === 'galla_history') {
      headers = ['तारीख','सिस्टम अपेक्षित (₹)','गिना गया कैश (₹)','अंतर (₹)']; rows = (f.gallaLogs || []).slice().reverse().map(g => [VX.utils.fmtDate(g.date), g.expected.toFixed(2), g.counted.toFixed(2), g.diff.toFixed(2)]);
    } else if (id === 'unpaid_bills') {
      headers = ['तारीख','बिल नं.','प्रकार','पार्टी','कुल राशि','प्राप्त','बकाया (₹)']; rows = f.invoices.filter(i => i.balanceDue > 0 && inRange(i.date)).map(i => [VX.utils.fmtDate(i.date), i.docNo, i.type, i.partyName, i.grandTotal.toFixed(2), i.paidTotal.toFixed(2), i.balanceDue.toFixed(2)]);
    } else if (id === 'stock_summary') {
      headers = ['आइटम','गोदाम','स्टॉक','खरीद रेट','खरीद वैल्यू (₹)','सेल वैल्यू (₹)','अनुमानित लाभ (₹)']; let pTot = 0, sTot = 0;
      rows = f.items.map(it => { const pv = it.stock * it.purchasePrice, sv = it.stock * (it.wholesalePrice || it.salePrice); pTot += pv; sTot += sv; return [it.name, it.godown || 'Main', it.stock + ' ' + it.unit, it.purchasePrice, pv.toFixed(2), sv.toFixed(2), (sv - pv).toFixed(2)]; });
      summary = [{ k: 'खरीद मूल्य पर स्टॉक', v: VX.utils.fmtINR(pTot) }, { k: 'सेल मूल्य पर स्टॉक', v: VX.utils.fmtINR(sTot) }];
    } else if (id === 'low_stock') {
      headers = ['आइटम','कोड','मौजूदा स्टॉक','मिनिमम स्टॉक','सुझावित ऑर्डर मात्रा']; rows = f.items.filter(i => i.stock <= i.minStock).map(i => [i.name, i.code, i.stock + ' ' + i.unit, i.minStock, Math.max(1, (i.minStock * 2) - i.stock) + ' ' + i.unit]);
    } else if (id === 'expiry_alert') {
      headers = ['आइटम','बैच नं.','एक्सपायरी डेट','शेष दिन','स्टॉक','जोखिम वैल्यू (₹)'];
      rows = f.items.filter(i => i.expiry).map(i => ({ i, d: VX.utils.daysBetween(today, i.expiry) })).filter(x => x.d <= 120).sort((a,b) => a.d - b.d).map(x => [x.i.name, x.i.batchNo || '-', VX.utils.fmtDate(x.i.expiry), x.d < 0 ? 'EXPIRED (' + Math.abs(x.d) + 'd ago)' : (x.d + ' दिन'), x.i.stock + ' ' + x.i.unit, (x.i.stock * x.i.purchasePrice).toFixed(2)]);
    } else if (id === 'dead_stock') {
      const soldIds = new Set(); sales.forEach(inv => (inv.items||[]).forEach(it => { if (it.itemId) soldIds.add(it.itemId); }));
      const dead = f.items.filter(i => !soldIds.has(i.id) && i.stock > 0);
      headers = ['आइटम','गोदाम','स्टॉक','अटकी पूंजी (₹)']; rows = dead.map(i => [i.name, i.godown || 'Main', i.stock + ' ' + i.unit, (i.stock * i.purchasePrice).toFixed(2)]);
      summary = [{ k: 'डेड स्टॉक आइटम', v: dead.length }, { k: 'कुल अटकी पूंजी', v: VX.utils.fmtINR(dead.reduce((s,i)=>s+i.stock*i.purchasePrice,0)) }];
    } else if (id === 'abc_analysis') {
      const m = {}; sales.forEach(inv => (inv.items||[]).forEach(it => { m[it.name] = (m[it.name] || 0) + it.total; }));
      const sorted = Object.entries(m).sort((a,b) => b[1] - a[1]), grand = sorted.reduce((s, x) => s + x[1], 0) || 1; let cum = 0;
      headers = ['आइटम','कुल बिक्री (₹)','हिस्सेदारी %','संचयी %','ABC श्रेणी'];
      rows = sorted.map(([n, v]) => { cum += v; const pct = (v / grand * 100), cp = (cum / grand * 100); return [n, v.toFixed(2), pct.toFixed(1) + '%', cp.toFixed(1) + '%', cp <= 70 ? 'A (टॉप हीरो)' : (cp <= 90 ? 'B (मध्यम)' : 'C (धीमा)')]; });
    } else if (id === 'godown_stock') {
      const m = {}; f.items.forEach(i => { const g = i.godown || 'Main Godown'; if (!m[g]) m[g]={g,cnt:0,qty:0,val:0}; m[g].cnt++; m[g].qty+=i.stock; m[g].val+=i.stock*i.purchasePrice; });
      headers = ['गोदाम','आइटम संख्या','कुल यूनिट्स','स्टॉक वैल्यू (₹)']; rows = Object.values(m).map(x => [x.g, x.cnt, x.qty.toFixed(1), x.val.toFixed(2)]);
    } else if (id === 'neg_stock') {
      headers = ['आइटम','कोड','मौजूदा स्टॉक']; rows = f.items.filter(i => i.stock <= 0).map(i => [i.name, i.code, i.stock + ' ' + i.unit]);
    } else if (id === 'item_margin') {
      headers = ['आइटम','खरीद (₹)','होलसेल (₹)','रिटेल (₹)','MRP (₹)','होलसेल मार्जिन %'];
      rows = f.items.map(i => { const w = i.wholesalePrice || i.salePrice; return [i.name, i.purchasePrice, w, i.salePrice, i.mrp, (i.purchasePrice > 0 ? ((w - i.purchasePrice) / i.purchasePrice * 100).toFixed(1) : '0') + '%']; });
    } else if (id === 'challan_est') {
      headers = ['तारीख','नंबर','प्रकार','पार्टी','कुल राशि (₹)']; rows = f.invoices.filter(i => ['Estimate','Challan','Sale Order'].includes(i.type)).map(i => [VX.utils.fmtDate(i.date), i.docNo, i.type, i.partyName, i.grandTotal.toFixed(2)]);
    } else if (id === 'staff_att' || id === 'staff_payroll') {
      const ym = VX.utils.monthISO();
      headers = id === 'staff_att' ? ['स्टाफ','पद','Present (P)','Half-Day','Absent (A)','Leave (L)','OT (घंटे)','देय दिन'] : ['स्टाफ','देय दिन','अर्जित वेतन','OT + कमीशन','एडवांस/फाइन','नेट देय वेतन (₹)'];
      rows = (f.staff || []).map(st => { const c = VX.staff.computePayrollForStaff(st, ym); return id === 'staff_att' ? [st.name, st.role, c.P, c.HD, c.A, c.L, c.otHours, c.payableDays] : [st.name, c.payableDays, c.earnedBasic, c.otPay + c.commission, c.advBal + c.fines, Math.max(0, c.netPayable)]; });
    } else if (id === 'staff_adv_cash') {
      headers = ['स्टाफ','पद','मोबाइल','एडवांस बकाया (₹)','हाथ में उगाही कैश (₹)']; rows = (f.staff || []).map(s => [s.name, s.role, s.phone || '-', VX.utils.num(s.advanceBal).toFixed(2), VX.utils.num(s.cashInHand).toFixed(2)]);
    } else if (id === 'expense_cat') {
      const m = {}; expenses.forEach(e => { m[e.category] = (m[e.category] || 0) + e.amount; }); const tot = Object.values(m).reduce((s, v) => s + v, 0) || 1;
      headers = ['खर्च कैटेगरी','कुल राशि (₹)','प्रतिशत %']; rows = Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k, v]) => [k, v.toFixed(2), (v / tot * 100).toFixed(1) + '%']);
    } else if (id === 'pnl') {
      const rev = sales.reduce((s,i)=>s+i.subTotal,0), cogs = sales.reduce((s,i)=>s+(i.items||[]).reduce((x,it)=>x+(it.qty+VX.utils.num(it.freeQty))*VX.utils.num(it.purchasePrice),0),0), gross = rev - cogs, totExp = expenses.reduce((s,e)=>s+e.amount,0), net = gross - totExp;
      headers = ['लाभ-हानि विवरण (P&L)','राशि (₹)']; rows = [['कुल बिक्री (टैक्सेबल आय)', rev.toFixed(2)], ['बिके माल की लागत (COGS)', '-' + cogs.toFixed(2)], ['सकल लाभ (Gross Profit)', gross.toFixed(2)], ['कुल व्यापार खर्च (Expenses)', '-' + totExp.toFixed(2)], ['शुद्ध मुनाफा (Net Profit)', net.toFixed(2)]];
      summary = [{ k: 'सकल लाभ', v: VX.utils.fmtINR(gross) }, { k: 'शुद्ध मुनाफा', v: VX.utils.fmtINR(net) }];
    } else if (id === 'balance_sheet') {
      const stockVal = f.items.reduce((s,i)=>s+i.stock*i.purchasePrice,0), rec = f.parties.reduce((s,p)=>{const b=VX.db.getPartyBalance(p.id); return s+(b>0?b:0);},0), pay = f.parties.reduce((s,p)=>{const b=VX.db.getPartyBalance(p.id); return s+(b<0?Math.abs(b):0);},0), adv = (f.staff||[]).reduce((s,st)=>s+VX.utils.num(st.advanceBal)+VX.utils.num(st.cashInHand),0);
      headers = ['संपत्ति (Assets)','राशि (₹)','देनदारी (Liabilities)','राशि (₹)'];
      rows = [['क्लोज़िंग स्टॉक (माल)', stockVal.toFixed(2), 'सप्लायर्स को देय (Payables)', pay.toFixed(2)], ['ग्राहकों से लेना है (Receivables)', rec.toFixed(2), 'नेट वर्थ / पूंजी (Capital Eq.)', Math.max(0, stockVal + rec + adv - pay).toFixed(2)], ['स्टाफ एडवांस व कैश', adv.toFixed(2), '', ''], ['कुल संपत्ति', (stockVal + rec + adv).toFixed(2), 'कुल देनदारी व पूंजी', (stockVal + rec + adv).toFixed(2)]];
    } else if (id === 'trial_balance') {
      const sTot = sales.reduce((s,i)=>s+i.grandTotal,0), pTot = purchases.reduce((s,i)=>s+i.grandTotal,0), eTot = expenses.reduce((s,e)=>s+e.amount,0), rec = f.parties.reduce((s,p)=>{const b=VX.db.getPartyBalance(p.id); return s+(b>0?b:0);},0), pay = f.parties.reduce((s,p)=>{const b=VX.db.getPartyBalance(p.id); return s+(b<0?Math.abs(b):0);},0);
      headers = ['खाता शीर्ष (Account Head)','डेबिट / Debit (₹)','क्रेडिट / Credit (₹)'];
      rows = [['Sales Account', '-', sTot.toFixed(2)], ['Purchase Account', pTot.toFixed(2), '-'], ['Expenses Account', eTot.toFixed(2), '-'], ['Sundry Debtors (Receivables)', rec.toFixed(2), '-'], ['Sundry Creditors (Payables)', '-', pay.toFixed(2)]];
    } else if (id === 'health_score') {
      const rev = sales.reduce((s,i)=>s+i.grandTotal,0) || 1, paid = sales.reduce((s,i)=>s+i.paidTotal,0), collRatio = Math.min(100, Math.round(paid / rev * 100));
      const lowRatio = f.items.length ? Math.round((1 - f.items.filter(i=>i.stock<=i.minStock).length / f.items.length) * 100) : 100;
      const expOk = f.items.length ? Math.round((1 - f.items.filter(i=>i.expiry && VX.utils.daysBetween(today, i.expiry)<=30).length / f.items.length) * 100) : 100;
      const overall = Math.round((collRatio * 0.45) + (lowRatio * 0.30) + (expOk * 0.25));
      headers = ['बिज़नेस स्वास्थ्य पैमाना','स्कोर (100 में से)','स्थिति व सुझाव'];
      rows = [['नकद वसूली दक्षता (Cash Collection)', collRatio + '/100', collRatio >= 70 ? 'उत्कृष्ट कैश फ्लो' : 'उगाही पर ध्यान दें'], ['स्टॉक उपलब्धता स्वास्थ्य', lowRatio + '/100', lowRatio >= 80 ? 'स्टॉक संतुलित है' : 'लो-स्टॉक आइटम मँगवाएँ'], ['एक्सपायरी सुरक्षा स्कोर', expOk + '/100', expOk >= 90 ? 'सुरक्षित' : 'नज़दीकी एक्सपायरी माल पहले निकालें'], ['कुल बिज़नेस हेल्थ स्कोर', overall + '/100', overall >= 75 ? '🌟 शानदार (Healthy)' : '⚡ सुधार की गुंजाइश']];
      summary = [{ k: 'ओवरऑल हेल्थ स्कोर', v: overall + ' / 100' }];
    } else if (id === 'audit_trail') {
      headers = ['समय','मॉड्यूल','एक्शन','विवरण']; rows = (f.auditLogs || []).slice(0, 150).map(a => [a.ts.replace('T', ' ').slice(0, 19), a.module, a.action, a.details]);
    }
    return { meta, headers, rows, summary };
  }
  function render(container) {
    if (activeReportId) {
      const r = buildReportData(activeReportId);
      container.innerHTML = '<div class="card"><div class="card-header"><div><button class="btn btn-xs btn-secondary" onclick="VX.reports.closeReport()" style="margin-bottom:6px;">← सभी 42 रिपोर्ट्स पर लौटें</button><h3 class="card-title">' + VX.utils.esc(r.meta.title) + '</h3><div class="text-muted" style="font-size:0.8rem;">' + VX.utils.esc(r.meta.desc) + '</div></div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><input type="date" class="input input-sm" style="width:140px;" value="' + fromDate + '" onchange="VX.reports.setDate(\'from\',this.value)"><input type="date" class="input input-sm" style="width:140px;" value="' + toDate + '" onchange="VX.reports.setDate(\'to\',this.value)"><button class="btn btn-secondary btn-sm" onclick="VX.reports.exportCurrent()">📥 Excel / CSV</button><button class="btn btn-primary btn-sm" onclick="VX.reports.printCurrent()">🖨️ प्रिंट / PDF</button></div></div>' + (r.summary.length ? '<div class="grid grid-3" style="margin-bottom:14px;">' + r.summary.map(s => '<div class="kpi-card kpi-accent-teal" style="padding:12px 16px;"><div class="kpi-label">' + VX.utils.esc(s.k) + '</div><div class="kpi-value" style="font-size:1.25rem;">' + VX.utils.esc(String(s.v)) + '</div></div>').join('') + '</div>' : '') + '<div class="table-wrap"><table class="data-table"><thead><tr>' + r.headers.map(h => '<th>' + VX.utils.esc(h) + '</th>').join('') + '</tr></thead><tbody>' + (r.rows.length ? r.rows.map(row => '<tr>' + row.map(c => '<td>' + VX.utils.esc(String(c)) + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + Math.max(1, r.headers.length) + '" class="text-center text-muted" style="padding:26px;">चुनी गई अवधि में कोई डेटा नहीं मिला।</td></tr>') + '</tbody></table></div></div>';
      return;
    }
    const cats = Array.from(new Set(CATALOG.map(c => c.cat))), q = searchQ.toLowerCase();
    const sections = cats.map(cat => {
      const items = CATALOG.filter(c => c.cat === cat && (!q || c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q)));
      if (!items.length) return '';
      return '<div class="card"><h3 class="card-title" style="margin-bottom:12px;">📊 ' + VX.utils.esc(cat) + ' (' + items.length + ')</h3><div class="grid grid-3">' + items.map(it => '<div class="report-card" onclick="VX.reports.openReport(\'' + it.id + '\')"><div class="report-card-title">' + VX.utils.esc(it.title) + '</div><div class="report-card-desc">' + VX.utils.esc(it.desc) + '</div></div>').join('') + '</div></div>';
    }).join('');
    container.innerHTML = '<div class="card" style="padding:16px 20px;"><div class="card-header" style="margin-bottom:0;"><div><h3 class="card-title">📈 42 एडवांस बिज़नेस रिपोर्ट्स (Vyapar से 3-4 गुना अधिक व बेहद आसान)</h3><div class="text-muted" style="font-size:0.82rem;">हर रिपोर्ट को 1-क्लिक में Excel/CSV डाउनलोड या A4 प्रिंट/PDF करें।</div></div><input class="input input-sm" style="width:260px;" placeholder="🔍 कोई भी रिपोर्ट खोजें..." value="' + VX.utils.esc(searchQ) + '" oninput="VX.reports.setSearch(this.value)"></div></div>' + sections;
  }
  function openReport(id) { activeReportId = id; render(document.getElementById('page-content')); }
  function closeReport() { activeReportId = null; render(document.getElementById('page-content')); }
  function setSearch(v) { searchQ = v; render(document.getElementById('page-content')); }
  function setDate(which, v) { if (which === 'from') fromDate = v; else toDate = v; render(document.getElementById('page-content')); }
  function exportCurrent() { if (!activeReportId) return; const r = buildReportData(activeReportId); VX.parser.exportCSV('VyaparX_' + activeReportId + '_' + VX.utils.todayISO() + '.csv', r.headers, r.rows); VX.utils.toast('रिपोर्ट Excel/CSV में डाउनलोड हो गई!', 'success'); }
  function printCurrent() {
    if (!activeReportId) return;
    const f = VX.db.firm(), r = buildReportData(activeReportId);
    VX.utils.printHTML('<div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:10px;"><div style="font-size:18px;font-weight:900;">' + VX.utils.esc(f.name) + '</div><div style="font-size:14px;font-weight:bold;">' + VX.utils.esc(r.meta.title) + '</div><div style="font-size:11px;">Printed: ' + VX.utils.fmtDate(VX.utils.todayISO()) + '</div></div><table class="p-table"><thead><tr>' + r.headers.map(h => '<th>' + VX.utils.esc(h) + '</th>').join('') + '</tr></thead><tbody>' + r.rows.map(row => '<tr>' + row.map(c => '<td>' + VX.utils.esc(String(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>', 'print-a4');
  }
  return { render, openReport, closeReport, setSearch, setDate, exportCurrent, printCurrent, CATALOG };
})();
